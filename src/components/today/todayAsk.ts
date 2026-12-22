import type { TodayItem } from '../../types/today';

/** The year and questions a Today item asks for: its own button and the + both start there. */
export function todayAsk(item: TodayItem): { series?: string; questions?: string } {
  return {
    ...('series' in item && item.series ? { series: item.series } : {}),
    ...(item.type === 'find_level' && item.half && item.upToQuestion
      ? { questions: `Q1–${item.upToQuestion}` }
      : {}),
  };
}
