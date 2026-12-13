import {
  EVIDENCE_SOURCES,
  LOST_REASONS,
  type EvidenceSource,
  type MarkEntry,
  type RedoItem,
  type RedoReason,
} from '../../types/marks';
import type { TodayItemType } from '../../types/today';
import { readinessBucket } from '../../utils/readiness';

/**
 * Payloads for the mark bank events (ux.md §8.1, approved 13 Dec 2026). Same rule as
 * blurt/checkinEvent.ts: each payload is built from an allow-list of enums, counts, booleans and
 * buckets, checked at runtime, so question text, series, topic names, ids and raw marks can't reach
 * logEvent/PostHog even when a caller passes a whole MarkEntry.
 *
 *   logEvent('marks_logged', buildMarksLogged({ entry, openedAt, entryPoint: 'ready' }))
 */

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

export const ENTRY_POINTS = ['ready', 'today', 'exam_detail', 'topic'] as const;
export type EntryPoint = (typeof ENTRY_POINTS)[number];
export const LOG_STEPS = ['paper', 'marks', 'topics', 'autopsy'] as const;
export type LogStep = (typeof LOG_STEPS)[number];
const KINDS = ['quick', 'paper'] as const;
const REDO_REASONS: readonly RedoReason[] = ['didnt_know', 'careless', 'misread', 'unknown'];
const ACTION_TYPES = ['redo', 'drill', 'timed', 'find_level', 'timing'] as const;
export type TodayActionType = Exclude<TodayItemType, 'review'>;
const LINK_SOURCES = ['picker', 'redo', 'today'] as const;
export type LinkSource = (typeof LINK_SOURCES)[number];

export type AvailableBucket = '1-10' | '11-30' | '31-60' | '61+';
export type DurationBucket = '<10s' | '10-20s' | '20-40s' | '40-90s' | '90s+';

export function availableBucket(available: number): AvailableBucket {
  if (available <= 10) return '1-10';
  if (available <= 30) return '11-30';
  return available <= 60 ? '31-60' : '61+';
}

export function durationBucket(ms: number): DurationBucket {
  const s = ms / 1000;
  if (s < 10) return '<10s';
  if (s < 20) return '10-20s';
  if (s < 40) return '20-40s';
  return s < 90 ? '40-90s' : '90s+';
}

export type MarksLoggedPayload = {
  kind: 'quick' | 'paper';
  source: EvidenceSource;
  has_series: boolean;
  has_questions: boolean;
  topics_tagged: number;
  reasons_tagged: number;
  available_bucket: AvailableBucket;
  pct_bucket: string;
  timed: boolean;
  duration_bucket: DurationBucket;
  entry_point: EntryPoint;
};

/** `openedAt` = when the log sheet opened (ms); `savedAt` defaults to now. */
export function buildMarksLogged(input: {
  entry: MarkEntry;
  openedAt: number;
  savedAt?: number;
  entryPoint: EntryPoint;
}): MarksLoggedPayload {
  const { entry } = input;
  const paper = entry.kind === 'paper';
  const topicIds = paper
    ? entry.lostQuestions.flatMap((q) => (q.topicId ? [q.topicId] : []))
    : entry.topicTags.map((t) => t.topicId);
  const reasons = (paper ? entry.lostQuestions : entry.topicTags).filter(
    (x) => !!x.reason && LOST_REASONS.includes(x.reason),
  );
  return {
    kind: oneOf(entry.kind, KINDS, 'quick'),
    source: oneOf(entry.source, EVIDENCE_SOURCES, 'other'),
    has_series: !!entry.series,
    has_questions: !!entry.questions,
    topics_tagged: new Set(topicIds).size,
    reasons_tagged: reasons.length,
    available_bucket: availableBucket(entry.available),
    pct_bucket: readinessBucket(
      Math.round((100 * entry.earned) / Math.max(1, entry.available)) || 0,
    ),
    timed: entry.timed === true,
    duration_bucket: durationBucket((input.savedAt ?? Date.now()) - input.openedAt),
    entry_point: oneOf(input.entryPoint, ENTRY_POINTS, 'ready'),
  };
}

/** `marks_log_abandoned` */
export function buildMarksLogAbandoned(input: { step: LogStep; kind: 'quick' | 'paper' }): {
  step: LogStep;
  kind: 'quick' | 'paper';
} {
  return { step: oneOf(input.step, LOG_STEPS, 'paper'), kind: oneOf(input.kind, KINDS, 'quick') };
}

/** `redo_result`. Pass the item as it was BEFORE the try; `step` is 1-based ("Redo 1 of 3"). */
export function buildRedoResult(input: {
  item: Pick<RedoItem, 'step' | 'reason'>;
  result: 'full' | 'partial';
}): { result: 'full' | 'partial'; step: number; reason: RedoReason } {
  return {
    result: oneOf(input.result, ['full', 'partial'] as const, 'partial'),
    step: Math.min(3, Math.max(1, Math.round(Number(input.item.step) || 0) + 1)),
    reason: oneOf(input.item.reason, REDO_REASONS, 'unknown'),
  };
}

/** `redo_skipped` */
export function buildRedoSkipped(input: { action: 'not_now' | 'remove' }): {
  action: 'not_now' | 'remove';
} {
  return { action: oneOf(input.action, ['not_now', 'remove'] as const, 'not_now') };
}

/** `today_action_started` ('review' items have nothing to start, so no event). */
export function buildTodayActionStarted(input: { type: TodayActionType }): {
  type: TodayActionType;
} {
  return { type: oneOf(input.type, ACTION_TYPES, 'drill') };
}

/** `past_paper_link_opened` */
export function buildPastPaperLinkOpened(input: { source: LinkSource }): { source: LinkSource } {
  return { source: oneOf(input.source, LINK_SOURCES, 'picker') };
}

/** `marks_migration_card` */
export function buildMigrationCard(input: { action: 'log' | 'dismiss' }): {
  action: 'log' | 'dismiss';
} {
  return { action: oneOf(input.action, ['log', 'dismiss'] as const, 'dismiss') };
}
