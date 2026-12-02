/* QA 2.0.0 Stage 1 — the real upgrade path: 1.7.0 (App Store) → 2.0 in one step (founder batch 5,
 * 1.8 never ships).
 *
 * The snapshot below is written exactly the way 1.7.0 wrote it (checked against `git show v1.7.0:`):
 * - 1.7.0 storage.ts scoped EVERY key as `${KEY}_${uid}` once signed in (userScope.ts), and its
 *   AuthContext ran migrateToUserScope(uid) on login, so a 1.7.0 device holds uid-scoped keys.
 *   Unscoped keys only exist from pre-scoping installs that never signed in on a scoping build,
 *   or from writes made before auth resolved (logs). Both are covered.
 * - Values are plain JSON.stringify of the 1.7.0 types: Topic.confidence 0–5, PracticeAttempt with
 *   optional note, WeeklyPlan with NO `mode` / `rolledOn`, manual plans saved with topicsPerDay 0,
 *   NotifSettings with NO `mainEnabled`, no NE_REMINDER_STATE_V1, no NE_BLURTS_V1.
 * - 1.7.0 notificationService scheduled: 'ne-mandatory-reminder' (DAILY 18:00),
 *   'ne-extra-reminder' (DAILY, user time), 'ne-streak-nudge' (DATE 21:00), 'ne-weekly-summary' (DATE).
 *
 * Then 2.0 starts on it the way the app does: AuthContext (setActiveUserId → migrateToUserScope →
 * ensureStorageVersion → loads), App 'active' → rollAndReschedule(), RootNavigator → rescheduleAll().
 * Runs in Europe/London (jest.globalSetup.js). "Now" = Fri 4 Dec 2026 10:00, the first day 2.0 is live.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { STORAGE_KEYS } from '../keys';
import { setActiveUserId } from '../userScope';
import {
  ensureStorageVersion,
  getOnboardingDone,
  loadProfile,
  loadSubjects,
  loadTopics,
  migrateToUserScope,
} from '../nailexamsStorage';
import { loadAttempts } from '../practiceStorage';
import { loadPlan, loadPlanConfig } from '../planStorage';
import { loadNotifSettings, loadReminderState } from '../notificationStorage';
import { loadBlurts } from '../blurtStorage';
import { ensureRolledPlan } from '../../plan/rollingPlan';
import { rollAndReschedule } from '../../plan/rollAndReschedule';
import { rescheduleAll } from '../../notifications/notificationService';
import { checkForNewBadges, loadEarnedBadgeIds } from '../../badges/badgeService';
import type { Subject, Topic, UserProfile } from '../../../types/models';
import type { PlanConfig, PlanSession, WeeklyPlan } from '../../../types/plan';
import type { PracticeAttempt } from '../../../types/practice';

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///docs/',
  getInfoAsync: jest.fn(async () => ({ exists: false })),
  deleteAsync: jest.fn(async () => {}),
}));

// ── Stateful expo-notifications: what iOS has pending ───────────────────────────
type Trigger = { type: string; date?: Date; hour?: number; minute?: number };
type Req = {
  identifier: string;
  content: { title: string; body: string; data?: unknown };
  trigger: Trigger;
};
const mockPending = new Map<string, Req>();
const mockCancelled: string[] = [];
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date', DAILY: 'daily' },
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  getAllScheduledNotificationsAsync: jest.fn(async () =>
    [...mockPending.values()].map((r) => ({
      identifier: r.identifier,
      content: r.content,
      trigger: r.trigger,
    })),
  ),
  cancelScheduledNotificationAsync: jest.fn(async (id: string) => {
    mockCancelled.push(id);
    mockPending.delete(id);
  }),
  scheduleNotificationAsync: jest.fn(async (r: Req) => {
    mockPending.set(r.identifier, r);
    return r.identifier;
  }),
}));

// ── 1.7.0 snapshot ──────────────────────────────────────────────────────────────
const UID = 'fbUid170abc';
const NOW = new Date(2026, 11, 4, 10, 0); // Fri 4 Dec 2026, 10:00 UK
const TODAY = '2026-12-04';
const at = (iso: string, h: number, m = 0) => {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(y, mo - 1, d, h, m).getTime();
};
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const CREATED = at('2026-11-10', 19);
const subjects: Subject[] = [
  {
    id: '1762800000000-a1b2c3',
    name: 'AQA Biology',
    examLevel: 'GCSE',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
  {
    id: '1762800000001-d4e5f6',
    name: 'Edexcel Maths',
    examLevel: 'GCSE',
    createdAt: CREATED,
    updatedAt: CREATED,
  },
];
const [BIO, MAT] = subjects.map((s) => s.id);
const bioTopics: Topic[] = Array.from({ length: 25 }, (_, i) => ({
  id: `bio-${i}`,
  subjectId: BIO,
  name: `Cell biology part ${i + 1}`,
  confidence: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
}));
const matTopics: Topic[] = Array.from({ length: 25 }, (_, i) => ({
  id: `mat-${i}`,
  subjectId: MAT,
  name: `Algebra part ${i + 1}`,
  confidence: 0,
  createdAt: CREATED,
  updatedAt: CREATED,
}));

/** 1.7.0 auto plan: generated Mon 16 Nov, 30 days, 2/day, round-robin, Mon–Fri. */
function plan170(): WeeklyPlan {
  const ts = at('2026-11-16', 8);
  const sessions: PlanSession[] = [];
  let k = 0;
  for (let day = 0; day < 30; day++) {
    const d = new Date(2026, 10, 16 + day);
    const dow = (d.getDay() + 6) % 7;
    if (dow > 4) continue;
    for (const t of [bioTopics[k], matTopics[k]]) {
      const subj = subjects.find((s) => s.id === t.subjectId)!;
      sessions.push({
        id: `${ts}-${t.id}`,
        date: iso(d),
        subjectId: t.subjectId,
        topicId: t.id,
        title: `${subj.name} — ${t.name}`,
        status: 'PLANNED',
        createdAt: ts,
        updatedAt: ts,
      });
    }
    k++;
  }
  return {
    id: `${ts}-plan170`,
    planStart: '2026-11-16',
    weekStart: '2026-11-16',
    durationDays: 30,
    subjectIds: [BIO, MAT],
    topicsPerDay: 2,
    topicOrder: 'round-robin',
    sessionsPerDay: 2,
    sessions,
    createdAt: ts,
    updatedAt: ts,
  };
}

/** 1.7.0 manual plan (Plus): PlanSettingsScreen.onFinishManual saved topicsPerDay 0, no mode. */
function manualPlan170(): WeeklyPlan {
  const ts = at('2026-11-20', 20);
  const mk = (date: string, t: Topic): PlanSession => ({
    id: `${ts}-${date}-${t.id}`,
    date,
    subjectId: t.subjectId,
    topicId: t.id,
    title: `${subjects.find((s) => s.id === t.subjectId)!.name} — ${t.name}`,
    status: 'PLANNED',
    createdAt: ts,
    updatedAt: ts,
  });
  return {
    id: `${ts}-manual`,
    planStart: '2026-11-20',
    weekStart: '2026-11-20',
    durationDays: 30,
    subjectIds: [BIO, MAT],
    topicsPerDay: 0,
    topicOrder: 'subjects-first',
    sessionsPerDay: 0,
    sessions: [
      mk('2026-11-23', bioTopics[0]),
      mk('2026-11-25', matTopics[0]),
      mk('2026-12-04', bioTopics[1]),
      mk('2026-12-07', matTopics[3]),
      mk('2026-12-12', bioTopics[9]),
    ],
    createdAt: ts,
    updatedAt: ts,
  };
}

/**
 * Check-ins: every planned topic on its own day at 17:30 from 16 Nov to Wed 2 Dec (plus a weekend
 * of extra practice so 1.7.0's day-streak reached 7+), nothing on Thu 3 Dec, none yet today.
 */
function history(plan: WeeklyPlan): { attempts: PracticeAttempt[]; topics: Topic[] } {
  const attempts: PracticeAttempt[] = [];
  const conf = new Map<string, { c: 1 | 2 | 3 | 4 | 5; ts: number }>();
  let n = 0;
  const add = (
    topicId: string,
    subjectId: string,
    ts: number,
    c: 1 | 2 | 3 | 4 | 5,
    note?: string,
  ) => {
    attempts.push({
      id: `${ts}-att${n++}`,
      subjectId,
      topicId,
      ts,
      confidence: c,
      ...(note ? { note } : {}),
    });
    conf.set(topicId, { c, ts });
  };
  for (const s of plan.sessions) {
    if (s.date > '2026-12-02') continue;
    const i = Number(s.topicId.split('-')[1]);
    const c = ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5;
    add(
      s.topicId,
      s.subjectId,
      at(s.date, 17, 30),
      c,
      i === 2 ? 'Remember the mitochondria diagram' : undefined,
    );
  }
  add('bio-20', BIO, at('2026-11-21', 11), 2);
  add('mat-20', MAT, at('2026-11-22', 11), 5);
  attempts.sort((a, b) => a.ts - b.ts);
  const topics = [...bioTopics, ...matTopics].map((t) => {
    const h = conf.get(t.id);
    return h ? { ...t, confidence: h.c, lastPracticedAt: h.ts, updatedAt: h.ts } : t;
  });
  return { attempts, topics };
}

const profile: UserProfile = {
  examLevel: 'GCSE',
  examDates: [
    { subjectId: BIO, date: '2027-05-14' },
    { subjectId: MAT, date: '2027-05-21' },
  ],
  createdAt: CREATED,
  updatedAt: at('2026-11-12', 18),
};
const planConfig170: PlanConfig = {
  durationDays: 30,
  subjectIds: [BIO, MAT],
  topicsPerDay: 2,
  topicOrder: 'round-robin',
  studyDays: [0, 1, 2, 3, 4],
};
const notif170 = { extraEnabled: true, extraHour: 7, extraMinute: 30 }; // no mainEnabled in 1.7.0
const seen170 = [
  'first_checkin',
  'subject_added',
  'plan_created',
  'exam_set',
  'streak_3',
  'streak_7',
  'checkins_10',
  'topic_nailed',
  'week_complete',
  'progress_shared',
];

function snapshot(plan: WeeklyPlan): Record<string, unknown> {
  const { attempts, topics } = history(plan);
  return {
    [STORAGE_KEYS.storageVersion]: 1,
    [STORAGE_KEYS.onboardingDone]: true,
    [STORAGE_KEYS.profileV1]: profile,
    [STORAGE_KEYS.subjectsV1]: subjects,
    [STORAGE_KEYS.topicsV1]: topics,
    [STORAGE_KEYS.attemptsV1]: attempts,
    [STORAGE_KEYS.planV1]: plan,
    [STORAGE_KEYS.planSettingsV1]: planConfig170,
    [STORAGE_KEYS.notifSettingsV1]: notif170,
    [STORAGE_KEYS.reviewPrompted]: true,
    [STORAGE_KEYS.weeklyGoalV1]: 10, // deprecated, still on disk
    [STORAGE_KEYS.badgesSeenV1]: seen170,
    [STORAGE_KEYS.progressShared]: true,
    [STORAGE_KEYS.logsV1]: [
      {
        id: 'l1',
        name: 'practice_checkin_saved',
        ts: at('2026-12-02', 17, 30),
        payload: { confidence: 3 },
      },
    ],
  };
}

async function write170(data: Record<string, unknown>, scoped: boolean): Promise<void> {
  await AsyncStorage.multiSet(
    Object.entries(data).map(([k, v]) => [scoped ? `${k}_${UID}` : k, JSON.stringify(v)]),
  );
  await AsyncStorage.setItem('NE_WALKTHROUGH_DONE', 'true'); // device-level, unscoped
}

/** What iOS had pending from 1.7.0's scheduleStudyReminder + scheduleWeeklySummary. */
function pending170(): void {
  const add = (identifier: string, trigger: Trigger, body: string) =>
    mockPending.set(identifier, { identifier, content: { title: 'NailExams', body }, trigger });
  add(
    'ne-mandatory-reminder',
    { type: 'daily', hour: 18, minute: 0 },
    'You have 2 topics planned today',
  );
  add(
    'ne-extra-reminder',
    { type: 'daily', hour: 7, minute: 30 },
    'You have 2 topics planned today',
  );
  add(
    'ne-streak-nudge',
    { type: 'date', date: new Date(2026, 11, 4, 21) },
    "Don't break your 2-day streak!",
  );
  add(
    'ne-weekly-summary',
    { type: 'date', date: new Date(2026, 11, 6, 20) },
    '3 check-ins this week, 2-day streak',
  );
}

/** 2.0 cold start after the App Store update, in app order. */
async function launch20(): Promise<void> {
  setActiveUserId(UID); // AuthContext onAuthStateChanged(u)
  await migrateToUserScope(UID);
  await ensureStorageVersion();
  await rollAndReschedule(); // App.tsx AppState 'active'
  await rescheduleAll(); // RootNavigator once tabs mount
}

const LEGACY_IDS = ['ne-mandatory-reminder', 'ne-streak-nudge', 'ne-extra-reminder'];
const raw = (k: string) => AsyncStorage.getItem(`${k}_${UID}`);

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  await AsyncStorage.clear();
  setActiveUserId(null);
  mockPending.clear();
  mockCancelled.length = 0;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('1.7.0 → 2.0, uid-scoped auto plan (what a real 1.7.0 device holds)', () => {
  const p = plan170();
  const snap = snapshot(p);

  async function upgraded() {
    await write170(snap, true);
    pending170();
    await launch20();
  }

  it('no data lost: every 1.7.0 record loads unchanged in 2.0', async () => {
    await upgraded();
    expect(await getOnboardingDone()).toBe(true);
    expect(await loadProfile()).toEqual(profile);
    expect(await loadSubjects()).toEqual(subjects);
    expect(await loadTopics()).toEqual(snap[STORAGE_KEYS.topicsV1]);
    expect(await loadAttempts()).toEqual(snap[STORAGE_KEYS.attemptsV1]);
    expect((await loadAttempts()).find((a) => a.note)?.note).toBe(
      'Remember the mitochondria diagram',
    );
    expect(await loadPlanConfig()).toEqual(planConfig170);
    expect(await loadNotifSettings()).toEqual({ mainEnabled: true, ...notif170 });
    expect(await loadBlurts()).toEqual([]);
  });

  it('every 1.7.0 key except the plan is byte-identical on disk after launch (2.0 only adds keys)', async () => {
    await upgraded();
    for (const [k, v] of Object.entries(snap)) {
      if (k === STORAGE_KEYS.planV1) continue;
      expect([k, await raw(k)]).toEqual([k, JSON.stringify(v)]);
    }
    expect(await AsyncStorage.getItem('NE_WALKTHROUGH_DONE')).toBe('true');
    // No unscoped copies were created by the 2.0 launch.
    const keys = await AsyncStorage.getAllKeys();
    expect(keys.filter((k) => k.startsWith('NE_') && !k.endsWith(`_${UID}`))).toEqual([
      'NE_WALKTHROUGH_DONE',
    ]);
  });

  it('the plan rolls once: past days and today kept verbatim, same id/start/length, future within the plan', async () => {
    await upgraded();
    const rolled = (await loadPlan())!;
    expect(rolled).not.toBeNull();
    expect(rolled.id).toBe(p.id);
    expect(rolled.planStart).toBe(p.planStart);
    expect(rolled.durationDays).toBe(30);
    expect(rolled.mode).toBe('auto');
    expect(rolled.rolledOn).toBe(TODAY);
    const upToToday = (pl: WeeklyPlan) => pl.sessions.filter((s) => s.date <= TODAY);
    expect(upToToday(rolled)).toEqual(upToToday(p));
    const future = rolled.sessions.filter((s) => s.date > TODAY);
    expect(future.length).toBeGreaterThan(0);
    for (const s of future) {
      expect(s.date <= '2026-12-15').toBe(true);
      const dow = (new Date(`${s.date}T12:00:00`).getDay() + 6) % 7;
      expect(dow).toBeLessThan(5); // 1.7.0 studyDays Mon–Fri respected
    }
    // never the same topic twice on one day, never more than topicsPerDay
    const byDay = new Map<string, string[]>();
    for (const s of rolled.sessions) byDay.set(s.date, [...(byDay.get(s.date) ?? []), s.topicId]);
    for (const [, ids] of byDay) {
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeLessThanOrEqual(2);
    }
    // weak topics (confidence ≤ 2, due) come back
    const weakDue = (snap[STORAGE_KEYS.topicsV1] as Topic[]).filter(
      (t) =>
        (t.confidence ?? 0) > 0 &&
        (t.confidence ?? 0) <= 2 &&
        t.lastPracticedAt! <= NOW.getTime() - 3 * 86400000,
    );
    expect(weakDue.length).toBeGreaterThan(0);
    expect(future.some((s) => weakDue.some((t) => t.id === s.topicId))).toBe(true);
  });

  it('a second foreground the same day does not rewrite the plan', async () => {
    await upgraded();
    const after1 = await raw(STORAGE_KEYS.planV1);
    jest.setSystemTime(new Date(2026, 11, 4, 19));
    expect(await ensureRolledPlan()).toBeNull();
    await rollAndReschedule();
    expect(await raw(STORAGE_KEYS.planV1)).toBe(after1);
  });

  it('badges seen in 1.7.0 stay earned (incl. re-based streak_7) and none is re-announced', async () => {
    await upgraded();
    const earned = await loadEarnedBadgeIds();
    expect(earned).toEqual(expect.arrayContaining(seen170));
    expect(await checkForNewBadges()).toEqual(expect.not.arrayContaining(seen170));
  });

  it('reminders: no NE_REMINDER_STATE_V1 → clean start; 1.7.0 ids (incl. 9pm streak nudge) cancelled; only 2.0 one-shots pending', async () => {
    await write170(snap, true);
    pending170();
    expect(await raw(STORAGE_KEYS.reminderStateV1)).toBeNull();
    await launch20();

    for (const id of LEGACY_IDS) expect(mockCancelled).toContain(id);
    const ids = [...mockPending.keys()];
    expect(ids.filter((id) => LEGACY_IDS.includes(id))).toEqual([]);
    const main = ids.filter((id) => id.startsWith('ne-main-'));
    const extra = ids.filter((id) => id.startsWith('ne-extra-'));
    expect(main.length).toBeGreaterThan(0);
    expect(extra.length).toBeGreaterThan(0); // 1.7.0 extra reminder (07:30) carried over
    expect(ids.filter((id) => id === 'ne-weekly-summary')).toHaveLength(1);
    for (const r of mockPending.values()) {
      expect(r.trigger.type).toBe('date'); // no DAILY repeats left
      expect(r.trigger.date!.getTime()).toBeGreaterThan(NOW.getTime());
      expect(`${r.content.title} ${r.content.body}`).not.toMatch(/streak|don.t break|in a row/i);
    }
    for (const id of extra) {
      const d = mockPending.get(id)!.trigger.date!;
      expect([d.getHours(), d.getMinutes()]).toEqual([7, 30]);
    }
    // Tonight's reminder exists (today has planned, unchecked topics).
    expect(
      [...mockPending.values()].some(
        (r) => r.identifier.startsWith('ne-main-') && iso(r.trigger.date!) === TODAY,
      ),
    ).toBe(true);

    const state = await loadReminderState();
    expect(state.sent).toEqual([]);
    expect(state.extraSent).toEqual([]);
    expect(state.pending.sort()).toEqual(
      main.map((id) => mockPending.get(id)!.trigger.date!.getTime()).sort(),
    );
  });

  it('a second rebuild does not stack reminders', async () => {
    await upgraded();
    const before = [...mockPending.keys()].sort();
    await rescheduleAll();
    expect([...mockPending.keys()].sort()).toEqual(before);
  });
});

describe('1.7.0 → 2.0, manual plan (Plus)', () => {
  const p = manualPlan170();
  const snap = snapshot(p);

  it('the manual plan is never rolled: byte-identical after launch and after a forced roll', async () => {
    await write170(snap, true);
    pending170();
    await launch20();
    expect(await raw(STORAGE_KEYS.planV1)).toBe(JSON.stringify(p));
    expect(await ensureRolledPlan({ force: true })).toBeNull();
    expect(await raw(STORAGE_KEYS.planV1)).toBe(JSON.stringify(p));
    expect(await loadPlan()).toEqual(p);
  });

  it('other data survives and reminders still rebuild cleanly from the manual plan', async () => {
    await write170(snap, true);
    pending170();
    await launch20();
    expect(await loadTopics()).toEqual(snap[STORAGE_KEYS.topicsV1]);
    expect(await loadAttempts()).toEqual(snap[STORAGE_KEYS.attemptsV1]);
    for (const id of LEGACY_IDS) expect(mockPending.has(id)).toBe(false);
    expect([...mockPending.keys()].some((id) => id.startsWith('ne-main-'))).toBe(true);
    expect(await loadEarnedBadgeIds()).toEqual(
      expect.arrayContaining(['plan_created', 'streak_3', 'streak_7']),
    );
  });
});

describe('1.7.0 → 2.0, unscoped keys', () => {
  it('a pre-scoping (unscoped) snapshot migrates to the uid on first 2.0 login, nothing lost, then rolls', async () => {
    const p = plan170();
    const snap = snapshot(p);
    await write170(snap, false);
    await launch20();
    for (const [k, v] of Object.entries(snap)) {
      expect(await AsyncStorage.getItem(k)).toBeNull(); // moved, not copied
      if (k === STORAGE_KEYS.planV1) continue;
      expect([k, await raw(k)]).toEqual([k, JSON.stringify(v)]);
    }
    const rolled = (await loadPlan())!;
    expect(rolled.sessions.filter((s) => s.date <= TODAY)).toEqual(
      p.sessions.filter((s) => s.date <= TODAY),
    );
    expect(await loadEarnedBadgeIds()).toEqual(expect.arrayContaining(seen170));
  });

  it('stray unscoped keys (written before auth resolved) never overwrite the scoped 1.7.0 data', async () => {
    const snap = snapshot(plan170());
    await write170(snap, true);
    await AsyncStorage.setItem(
      STORAGE_KEYS.logsV1,
      JSON.stringify([{ id: 'pre', name: 'app_open', ts: 1 }]),
    );
    await AsyncStorage.setItem(STORAGE_KEYS.subjectsV1, JSON.stringify([]));
    await launch20();
    expect(await loadSubjects()).toEqual(subjects);
    expect(await raw(STORAGE_KEYS.logsV1)).toBe(JSON.stringify(snap[STORAGE_KEYS.logsV1]));
  });
});

describe('1.7.0 → 2.0, students who checked in ahead of the plan', () => {
  // 1.7.0 counted a session as done when its topic had any confidence. 2.0 (852fd65) needs a check-in
  // on the session's own date. A 1.7.0 student who did a week's topics early saw "Week complete"
  // earned in 1.7.0; that badge must not disappear on upgrade ("badges already seen stay earned").
  // BUG (QA 2.0 Stage 1, Low-Medium): it does. badgeService only keeps streak_3/7/30 sticky.
  // Fix: treat every seen badge as earned (or add week_complete / four_week_run to STICKY_IDS).
  // Flip to it() once fixed.
  it('week_complete seen in 1.7.0 stays earned when the week was checked in early', async () => {
    const p = plan170();
    const weekTopics = p.sessions.filter((s) => s.date >= '2026-11-30' && s.date <= '2026-12-04');
    const attempts: PracticeAttempt[] = weekTopics.map((s, i) => ({
      id: `early${i}`,
      subjectId: s.subjectId,
      topicId: s.topicId,
      ts: at('2026-11-29', 15, i),
      confidence: 4,
    }));
    const topics = [...bioTopics, ...matTopics].map((t) =>
      weekTopics.some((s) => s.topicId === t.id)
        ? { ...t, confidence: 4 as const, lastPracticedAt: at('2026-11-29', 15) }
        : t,
    );
    await write170(
      {
        ...snapshot(p),
        [STORAGE_KEYS.topicsV1]: topics,
        [STORAGE_KEYS.attemptsV1]: attempts,
        [STORAGE_KEYS.badgesSeenV1]: ['first_checkin', 'plan_created', 'week_complete'],
      },
      true,
    );
    await launch20();
    expect(await loadEarnedBadgeIds()).toContain('week_complete');
  });
});
