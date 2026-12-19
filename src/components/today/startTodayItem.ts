import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { logEvent } from '../../services/logging/logEvent';
import { buildTodayActionStarted } from '../../services/marks/markEvents';
import { openLogMarks, openRedoList } from '../../navigation/marksLauncher';
import type { AppTabParamList } from '../../navigation/TabNavigator';
import { paperRowFor, type MarksModel } from '../../utils/marksReadiness';
import type { TodayItem } from '../../types/today';

/**
 * What a Today item's main button does, shared by its card on Today and by Next up on Ready:
 * redo → the redo list, timed paper / last questions → the timer, the rest → the log sheet.
 * Each fires `today_action_started` with the item type, as the Today card always has.
 */

type TabNav = Pick<BottomTabNavigationProp<AppTabParamList>, 'navigate'>;
/** Where the student started it: Today's card or Next up on Ready. */
export type StartedFrom = 'today' | 'ready';

const started = (type: Exclude<TodayItem['type'], 'review'>) =>
  void logEvent('today_action_started', buildTodayActionStarted({ type }));

export type TodayMainAction = 'redo' | 'timer' | 'log' | null;

/** The card's main action; null for a review with nothing left to redo. */
export function todayMainAction(item: TodayItem, model: MarksModel): TodayMainAction {
  if (item.type === 'redo') return 'redo';
  if (item.type === 'timed' || item.type === 'timing') return 'timer';
  if (item.type !== 'review') return 'log';
  const row = paperRowFor(model, item);
  return model.redoItems.some((r) => r.status === 'open' && paperRowFor(model, r) === row)
    ? 'redo'
    : null;
}

export function logTodayItem(item: TodayItem, from: StartedFrom = 'today'): void {
  if (item.type === 'review' || item.type === 'redo') return;
  started(item.type);
  const whole = item.type === 'timed' || (item.type === 'find_level' && !item.half);
  openLogMarks({
    entryPoint: from,
    subjectId: item.subjectId,
    paperId: item.paperId,
    kind: whole ? 'paper' : 'quick',
    ...(item.type === 'drill' ? { topicId: item.topicId } : {}),
    ...('series' in item && item.series ? { series: item.series } : {}),
    ...(item.type === 'find_level' && item.half && item.upToQuestion
      ? { questions: `Q1–${item.upToQuestion}` }
      : {}),
  });
}

export function openTodayRedo(item: TodayItem): void {
  if (item.type === 'redo') started('redo');
  openRedoList({ subjectId: item.subjectId, paperId: item.paperId });
}

/** Ends on Today either way: SessionScreen (left untouched) reads returnTo 'Home' as Exam detail. */
export function startTodayTimer(item: TodayItem, tabNav: TabNav) {
  if (item.type !== 'timed' && item.type !== 'timing') return;
  started(item.type);
  tabNav.navigate('Practice', {
    screen: 'Session',
    initial: false, // keep the Subjects list underneath, so leaving really closes the timer
    params: {
      mode: 'timed',
      subjectId: item.subjectId,
      paperId: item.paperId,
      series: item.series,
      ...(item.type === 'timing' ? { minutes: item.minutes } : {}),
      returnTo: 'Plan',
    },
  });
}

/** Next up on Ready: the same thing the card's main button does. False when there is nothing. */
export function startTodayItem(
  item: TodayItem,
  model: MarksModel,
  tabNav: TabNav,
  from: StartedFrom,
): boolean {
  const action = todayMainAction(item, model);
  if (action === 'redo') openTodayRedo(item);
  else if (action === 'timer') startTodayTimer(item, tabNav);
  else if (action === 'log') logTodayItem(item, from);
  return action != null;
}
