import { getJson, setJson } from '../storage/storage';
import { STORAGE_KEYS } from '../storage/keys';
import { loadPlanConfig } from '../storage/planStorage';
import { loadMarksModel } from '../marks/loadMarksModel';
import { buildToday, isTodayItemDone } from '../../utils/buildToday';
import { addDays, minutesPerDayOf } from '../../utils/studyDays';
import { paperRowFor, type MarksModel } from '../../utils/marksReadiness';
import { isRedoDue } from '../../utils/redo';
import type { TodayItem, TodayPlan, TodaySnapshot } from '../../types/today';

/**
 * Today's list, made once per day and kept (NE_TODAY_V1), so it doesn't reshuffle or refill while
 * the student works through it. Separate from the 2.0 rolling plan (NE_PLAN_V1), which it never
 * reads or writes: manual plans and old plan history are safe by construction.
 */

export type TodayView = {
  plan: TodayPlan;
  /** plan.items with their state; redos that were snoozed or removed are left out. */
  items: { item: TodayItem; done: boolean }[];
  /** "Today: all done. Nice." */
  allDone: boolean;
  /** The timed paper was put off today. Pass it to buildExamRows as `skipTimed`. */
  timedOff: boolean;
  model: MarksModel;
};

const drillTopics = (items: TodayItem[]) =>
  items.flatMap((i) => (i.type === 'drill' ? [i.topicId] : []));

function inputsKey(model: MarksModel, minutes: number, studyDays: readonly number[]): string {
  const papers = model.papers.filter((p) => !p.hidden).map((p) => [p.key, p.date]);
  return JSON.stringify([minutes, [...studyDays].sort(), papers]);
}

/** Pure: snapshot + what has been logged since → what to show. */
export function resolveToday(snapshot: TodaySnapshot, model: MarksModel): TodayView {
  const before = new Set(snapshot.doneIds);
  const items = snapshot.plan.items
    .map((item) => ({
      item,
      done: before.has(item.id) || isTodayItemDone(item, model, snapshot.builtAt),
    }))
    .filter(({ item, done }) => {
      if (done || item.type !== 'redo') return true;
      const r = model.redoItems.find((x) => x.id === item.redoItemId);
      // Snoozed ("Not now" moves the due date on), removed, or deleted with its log.
      return !!r && isRedoDue(r, paperRowFor(model, r)?.date ?? null, model.todayISO);
    });
  const loggable = items.filter((i) => i.item.type !== 'review');
  return {
    plan: snapshot.plan,
    items,
    allDone: loggable.length > 0 && loggable.every((i) => i.done),
    timedOff: !!snapshot.timedOff,
    model,
  };
}

/**
 * Loads (or makes) today's list. Call on focus and after every log / redo. The list is remade only
 * when the day, the minutes, the study days, or the papers and their dates change (items already
 * done stay at the top), or when nothing is left because every redo was snoozed.
 */
export function ensureToday(now: Date = new Date()): Promise<TodayView> {
  return todayView(now, false);
}

/**
 * "Not now" on a timed paper: it goes, today fills up with the usual items (what's done stays), and
 * it is offered again on the next study day. Does nothing when there is no timed paper left to do.
 */
export function putOffTimed(now: Date = new Date()): Promise<TodayView> {
  return todayView(now, true);
}

async function todayView(now: Date, putOff: boolean): Promise<TodayView> {
  const [model, config, prev] = await Promise.all([
    loadMarksModel(now),
    loadPlanConfig(),
    getJson<TodaySnapshot | null>(STORAGE_KEYS.todayV1, null),
  ]);
  const minutes = minutesPerDayOf(config);
  const key = inputsKey(model, minutes, config.studyDays);
  const sameDay = prev?.plan.date === model.todayISO ? prev : null;
  const current = sameDay ? resolveToday(sameDay, model) : null;
  const puttingOff = putOff && !!current?.items.some((i) => i.item.type === 'timed' && !i.done);
  if (sameDay && current && sameDay.inputsKey === key && !puttingOff) {
    if (current.items.length > 0 || sameDay.plan.kind === 'rest') return current;
  }

  const done = (current?.items ?? [])
    .filter((i) => i.done && paperRowFor(model, i.item)?.hidden === false)
    .map((i) => i.item);
  const yesterdayTopicIds = sameDay
    ? sameDay.yesterdayTopicIds
    : prev && prev.plan.date === addDays(model.todayISO, -1)
      ? drillTopics(prev.plan.items)
      : [];
  const timedOff = puttingOff || !!sameDay?.timedOff;
  const snapshot: TodaySnapshot = {
    plan: buildToday(model, {
      minutes,
      studyDays: config.studyDays,
      yesterdayTopicIds,
      done,
      skipTimed: timedOff,
    }),
    builtAt: now.getTime(),
    inputsKey: key,
    doneIds: done.map((i) => i.id),
    yesterdayTopicIds,
    ...(timedOff ? { timedOff } : {}),
  };
  await setJson(STORAGE_KEYS.todayV1, snapshot);
  return resolveToday(snapshot, model);
}

/** What a coming day would look like if nothing more is logged (reminder copy). Never stored. */
export async function previewDay(day: Date): Promise<TodayPlan> {
  const [model, config] = await Promise.all([loadMarksModel(day), loadPlanConfig()]);
  return buildToday(model, { minutes: minutesPerDayOf(config), studyDays: config.studyDays });
}
