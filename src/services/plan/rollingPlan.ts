import { generatePlan } from './generateWeeklyPlan';
import { loadPlan, savePlan, loadPlanConfig } from '../storage/planStorage';
import { loadSubjects, loadTopics, loadProfile } from '../storage/nailexamsStorage';
import { loadAttempts } from '../storage/practiceStorage';
import { loadBlurts, latestBlurtByTopic } from '../storage/blurtStorage';
import { hasBlurtGap } from '../../utils/selfMark';
import { now as nowMs } from '../../utils/time';
import { planExamDatesFromProfile, topicAwarePapersFor } from '../../utils/examDates';
import { topicsForPlan } from '../../utils/readiness';
import type { Subject, Topic, ExamDate } from '../../types/models';
import type { PlanConfig, WeeklyPlan } from '../../types/plan';
import type { PracticeAttempt } from '../../types/practice';
import type { Blurt } from '../../types/blurt';

/**
 * Auto-rolling plan (2.0). Auto plans used to be frozen at generation, with each topic at most
 * once. Now, once a day (and after each check-in), the days from TOMORROW to the plan's end are
 * regenerated from current confidence + blurt marks, so weak and blurt-gap topics come back.
 * Past days and today stay exactly as they were (today's topic may already be named in a
 * reminder). Manual (Plus) plans are never touched.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isManualPlan(plan: WeeklyPlan): boolean {
  if (plan.mode) return plan.mode === 'manual';
  return plan.topicsPerDay === 0; // ≤1.7 manual plans
}

/** Days before a checked-in topic is due again for review. */
export function reviewIntervalDays(confidence: number, gap: boolean): number {
  if (gap) return 2;
  if (confidence <= 2) return 3;
  if (confidence === 3) return 7;
  return 14;
}

/**
 * Checked-in topics that are due and need another go: weak (≤3) or with a blurt gap.
 * Ordered: blurt gap first, then lowest confidence, then most overdue.
 */
export function computeResurfaceIds(topics: Topic[], blurts: Blurt[], now: number): string[] {
  const latest = latestBlurtByTopic(blurts);
  const due: { id: string; gap: boolean; conf: number; overdue: number }[] = [];
  for (const t of topics) {
    const conf = t.confidence ?? 0;
    if (conf === 0 || !t.lastPracticedAt) continue;
    const b = latest.get(t.id);
    // Only a blurt from the latest check-in counts; a later tap check-in supersedes it.
    const gap = !!b && b.ts >= t.lastPracticedAt - 60_000 && hasBlurtGap(b);
    if (!gap && conf > 3) continue;
    const overdue = (now - t.lastPracticedAt) / DAY_MS - reviewIntervalDays(conf, gap);
    if (overdue < 0) continue;
    due.push({ id: t.id, gap, conf, overdue });
  }
  due.sort((a, b) => Number(b.gap) - Number(a.gap) || a.conf - b.conf || b.overdue - a.overdue);
  return due.map((d) => d.id);
}

export function rollPlan(params: {
  plan: WeeklyPlan | null;
  subjects: Subject[];
  topics: Topic[];
  config: PlanConfig;
  attempts: PracticeAttempt[];
  blurts: Blurt[];
  examDates?: ExamDate[];
  now?: number;
  /** Re-roll even if already rolled today (after a check-in). */
  force?: boolean;
}): WeeklyPlan | null {
  const { plan } = params;
  if (!plan || isManualPlan(plan)) return null;

  const nowTs = params.now ?? Date.now();
  const today = new Date(nowTs);
  today.setHours(0, 0, 0, 0);
  const todayISO = toISODate(today);

  if (!params.force && (plan.rolledOn === todayISO || plan.planStart === todayISO)) return null;

  const end = fromISODate(plan.planStart);
  end.setDate(end.getDate() + plan.durationDays - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (tomorrow.getTime() > end.getTime()) return null; // plan finished: student makes a new one

  const days = Math.round((end.getTime() - tomorrow.getTime()) / DAY_MS) + 1;
  const kept = plan.sessions.filter((s) => s.date <= todayISO);
  const todayTopicIds = new Set(kept.filter((s) => s.date === todayISO).map((s) => s.topicId));

  const fresh = generatePlan({
    subjects: params.subjects,
    topics: params.topics,
    config: {
      ...params.config,
      durationDays: plan.durationDays as PlanConfig['durationDays'],
      subjectIds: plan.subjectIds,
      topicsPerDay: plan.topicsPerDay as PlanConfig['topicsPerDay'],
      topicOrder: plan.topicOrder,
    },
    attempts: params.attempts,
    examDates: params.examDates ?? [],
    start: tomorrow,
    days,
    excludeTopicIds: todayTopicIds,
    resurfaceIds: computeResurfaceIds(params.topics, params.blurts, nowTs),
  });

  return {
    ...plan,
    mode: 'auto',
    rolledOn: todayISO,
    sessions: [...kept, ...fresh.sessions],
    updatedAt: nowMs(),
  };
}

let inFlight: Promise<WeeklyPlan | null> | null = null;

/**
 * Loads everything, rolls if due, saves. Safe to call on every focus: no-ops for manual plans,
 * no plan, a finished plan, or one already rolled today. Concurrent calls share one run.
 */
export function ensureRolledPlan(opts: { force?: boolean } = {}): Promise<WeeklyPlan | null> {
  if (inFlight) {
    // A forced roll (after a check-in) must see the new data: run again once the current one ends.
    return opts.force ? inFlight.then(() => ensureRolledPlan(opts)) : inFlight;
  }
  inFlight = (async () => {
    try {
      const plan = await loadPlan();
      if (!plan || isManualPlan(plan)) return null;
      const [subjects, topics, attempts, blurts, config, profile] = await Promise.all([
        loadSubjects(),
        loadTopics(),
        loadAttempts(),
        loadBlurts(),
        loadPlanConfig(),
        loadProfile(),
      ]);
      // 2.0: per-paper dates → earliest upcoming per subject; hidden papers' topics left out.
      const rolled = rollPlan({
        plan,
        subjects,
        config,
        attempts,
        blurts,
        topics: topicsForPlan({ subjects, topics, hiddenPaperIds: profile?.hiddenPaperIds }),
        examDates: planExamDatesFromProfile(
          subjects,
          profile,
          new Date(),
          topicAwarePapersFor(topics),
        ),
        force: opts.force,
      });
      if (!rolled) return null;
      // Re-check right before writing: never overwrite a plan replaced meanwhile (e.g. manual).
      const latest = await loadPlan();
      if (!latest || latest.id !== plan.id || isManualPlan(latest)) return null;
      await savePlan(rolled);
      return rolled;
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}
