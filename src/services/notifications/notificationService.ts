import * as Notifications from 'expo-notifications';
import { SchedulableTriggerInputTypes } from 'expo-notifications';
import { loadPlanConfig } from '../storage/planStorage';
import { getOnboardingDone, loadProfile, loadSubjects } from '../storage/nailexamsStorage';
import { loadMarks, loadRedoItems } from '../storage/marksStorage';
import {
  loadNotifSettings,
  loadReminderState,
  saveReminderState,
} from '../storage/notificationStorage';
import { getActiveUserId } from '../storage/userScope';
import { loadMarksModel } from '../marks/loadMarksModel';
import { ensureToday, previewDay } from '../today/todayService';
import { EXTRA_REMINDERS } from '../../notifications/messages';
import { examDatesForEndOfExams } from '../../utils/examDates';
import { loadActivity } from './activity';
import { cancelPaperAlarm } from './paperAlarm';
import { todaySummary } from './todayReminder';
import {
  buildExtraSchedule,
  buildReminderSchedule,
  buildWeeklySummary,
  learnUsualMinutes,
  toISODate,
  type ReminderData,
  type ReminderInput,
} from './reminderSchedule';

// ── Notification identifiers ───────────────────────────────────────────────────
const MAIN_PREFIX = 'ne-main-'; // ne-main-0 … ne-main-9 (rolling one-shots)
const EXTRA_PREFIX = 'ne-extra-'; // ne-extra-0 … ne-extra-9 (rolling one-shots)
const WEEKLY_ID = 'ne-weekly-summary';
/**
 * Old ids, always cancelled on rebuild: pre-1.8 frozen 6pm DAILY and 9pm nudge, and the
 * 1.8 beta's repeating DAILY extra reminder ('ne-extra-reminder', also matched by EXTRA_PREFIX).
 */
const LEGACY_IDS = ['ne-mandatory-reminder', 'ne-streak-nudge', 'ne-extra-reminder'];

function isDaily(id: string): boolean {
  return id.startsWith(MAIN_PREFIX) || id.startsWith(EXTRA_PREFIX) || LEGACY_IDS.includes(id);
}

function isOurs(id: string): boolean {
  return isDaily(id) || id === WEEKLY_ID;
}

async function cancelWhere(pred: (id: string) => boolean): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => pred(n.identifier))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
    );
  } catch {
    /* non-critical */
  }
}

async function canSchedule(): Promise<boolean> {
  if (!getActiveUserId()) return false; // logged out / deleted account: no reminders
  // Not onboarded (reset, or sign-up abandoned mid-onboarding): no subjects, no reminders.
  // RootNavigator cancels any that exist.
  if (!(await getOnboardingDone())) return false;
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

/**
 * Only the next few reminders name what's on Today: further out it would be the same line again and
 * again (nothing changes until the student logs something, which rebuilds all of this).
 */
const NAMED_REMINDERS = 3;

async function summariesFor(input: ReminderInput): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const { date } of buildReminderSchedule(input).slice(0, NAMED_REMINDERS)) {
    try {
      const iso = toISODate(date);
      let text: string | null;
      if (iso === toISODate(input.now)) {
        // Tonight: the list the student sees, minus what's done or put off.
        const today = await ensureToday(input.now);
        text = todaySummary(
          today.items.filter((i) => !i.done).map((i) => i.item),
          today.model,
        );
      } else {
        text = todaySummary((await previewDay(date)).items, await loadMarksModel(date));
      }
      if (text) out.set(iso, text);
    } catch {
      /* generic copy */
    }
  }
  return out;
}

// ── Public API ────────────────────────────────────────────────────────────────

export async function requestNotificationPermissions(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** Cancels every NailExams notification (logout): reminders and a timed paper's alert. */
export function cancelAllReminders(): Promise<void> {
  void cancelPaperAlarm();
  return serial(() => cancelWhere(isOurs));
}

/** Current iOS notification permission, for the Settings row. */
export async function getNotificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted' || status === 'denied' ? status : 'undetermined';
  } catch {
    return 'undetermined';
  }
}

/**
 * Rebuilds the main "kind rhythm" reminders and the optional extra reminder (both rolling
 * one-shot DATE triggers for the next 10 days, same day rules). Safe to call often: on app open,
 * on background, after every log, redo or rating and after a Settings change.
 * Schedule rules live in reminderSchedule.ts (pure, unit-tested).
 */
export function scheduleStudyReminder(): Promise<void> {
  return serial(async () => {
    try {
      // Not signed in yet (cold start before auth resolves) or no permission: leave the
      // existing schedule alone. Sign-out clears it via cancelAllReminders().
      if (!(await canSchedule())) return;
      const now = new Date();
      const [settings, activity, config, subjects, profile, state] = await Promise.all([
        loadNotifSettings(),
        loadActivity(),
        loadPlanConfig(),
        loadSubjects(),
        loadProfile(),
        loadReminderState(),
      ]);

      // Reminders whose time has passed since the last rebuild were delivered.
      const delivered = state.pending.filter((t) => t <= now.getTime());
      const sent = [...new Set([...state.sent, ...delivered])];
      const extraDelivered = state.extraPending.filter((t) => t <= now.getTime());
      const extraSent = [...new Set([...state.extraSent, ...extraDelivered])];

      const input = {
        now,
        activity,
        studyDays: config.studyDays,
        // 2.0: over only when every visible paper has a date and all are past (R6-5).
        examDates: examDatesForEndOfExams({
          subjects,
          examDates: profile?.examDates,
          hiddenPaperIds: profile?.hiddenPaperIds,
        }),
        sentTimes: sent,
      };
      const slots = settings.mainEnabled
        ? buildReminderSchedule({ ...input, summaries: await summariesFor(input) })
        : [];
      // With the main reminder on, the extra follows its days and back-off. With it off, the
      // extra backs off on its own delivered times, carried across rebuilds.
      const extras = settings.extraEnabled
        ? buildExtraSchedule(
            settings.mainEnabled ? input : { ...input, sentTimes: extraSent },
            settings.extraHour * 60 + settings.extraMinute,
            EXTRA_REMINDERS[0],
            settings.mainEnabled,
          )
        : [];

      await cancelWhere(isDaily);

      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        await Notifications.scheduleNotificationAsync({
          identifier: `${MAIN_PREFIX}${i}`,
          content: content(s.title, s.body, s.data),
          trigger: { type: SchedulableTriggerInputTypes.DATE, date: s.date },
        });
      }
      await saveReminderState({
        sent,
        pending: slots.map((s) => s.date.getTime()),
        extraSent,
        extraPending: extras.map((s) => s.date.getTime()),
      });

      for (let i = 0; i < extras.length; i++) {
        const s = extras[i];
        await Notifications.scheduleNotificationAsync({
          identifier: `${EXTRA_PREFIX}${i}`,
          content: content(s.title, s.body, s.data),
          trigger: { type: SchedulableTriggerInputTypes.DATE, date: s.date },
        });
      }

      const usual = learnUsualMinutes(activity, now);

      if (__DEV__) {
        // eslint-disable-next-line no-console
        console.log(
          `[NailExams] Scheduled ${slots.length} main reminder(s)` +
            ` | usual=${Math.floor(usual / 60)}:${String(usual % 60).padStart(2, '0')}` +
            ` | extra=${settings.extraEnabled ? `${settings.extraHour}:${String(settings.extraMinute).padStart(2, '0')} x${extras.length}` : 'off'}`,
          slots.map((s) => `${s.date.toLocaleString()} ${s.title}${s.backoff ? ' [backoff]' : ''}`),
        );
      }
    } catch (e) {
      if (__DEV__) console.warn('[NailExams] scheduleStudyReminder failed', e); // eslint-disable-line no-console
    }
  });
}

/**
 * Weekly summary: one-shot, next Sunday 8pm, computed fresh from the local logs every
 * time it is rebuilt. A zero week gets a "fresh start" message; nothing on or after the
 * last exam day. The Settings reminder toggle (`mainEnabled`) controls it too.
 */
export function scheduleWeeklySummary(): Promise<void> {
  return serial(async () => {
    try {
      if (!(await canSchedule())) return;
      const [entries, redoItems, profile, settings, subjects] = await Promise.all([
        loadMarks(),
        loadRedoItems(),
        loadProfile(),
        loadNotifSettings(),
        loadSubjects(),
      ]);
      const examDates = examDatesForEndOfExams({
        subjects,
        examDates: profile?.examDates,
        hiddenPaperIds: profile?.hiddenPaperIds,
      });
      const summary = settings.mainEnabled
        ? buildWeeklySummary({ entries, redoItems }, new Date(), examDates)
        : null;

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
