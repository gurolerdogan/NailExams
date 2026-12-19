import type { TodayItem } from '../../types/today';

/** The same picture for a kind of work on Ready's Next up and on its Today card. */
export function todayIcon(item: TodayItem) {
  switch (item.type) {
    case 'redo':
    case 'review':
      return 'refresh' as const;
    case 'timed':
    case 'timing':
      return 'timer-outline' as const;
    default:
      return 'create-outline' as const;
  }
}
