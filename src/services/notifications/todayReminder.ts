import { paperShortLabel } from '../../data/paperMap';
import { paperRowFor, type MarksModel } from '../../utils/marksReadiness';
import { subjectDisplayName } from '../../utils/subjectDisplay';
import { topicChipLabels } from '../../utils/topicLabel';
import type { TodayItem } from '../../types/today';

/**
 * What a reminder says about a day's Today list: "1 redo + a drill on Moments (Maths)".
 * Pure. Null when there is nothing to name (generic copy is used instead).
 */
export function todaySummary(items: TodayItem[], model: MarksModel): string | null {
  const rowOf = (i: TodayItem) => paperRowFor(model, i);
  const paperName = (i: TodayItem) => {
    const row = rowOf(i);
    if (!row) return null;
    const short = paperShortLabel(row.paper);
    return `${subjectDisplayName(row.subjectName)}${short ? ` ${short}` : ''}`;
  };

  const redos = items.filter((i) => i.type === 'redo');
  const next = items.find((i) => i.type !== 'redo');
  const redoPart = redos.length ? `${redos.length} redo${redos.length === 1 ? '' : 's'}` : null;

  let nextPart: string | null = null;
  if (next) {
    const row = rowOf(next);
    const paper = paperName(next);
    if (row && paper) {
      if (next.type === 'drill') {
        const topic = topicChipLabels(row.topics).get(next.topicId);
        if (topic) nextPart = `a drill on ${topic} (${subjectDisplayName(row.subjectName)})`;
      } else if (next.type === 'timed') nextPart = `a timed ${paper} paper`;
      else if (next.type === 'find_level') nextPart = `find your level on ${paper}`;
      else if (next.type === 'timing') nextPart = `the last 3 questions of ${paper}`;
      else if (next.type === 'review') nextPart = `a look over your ${paper} redo list`;
    }
  }
  if (redoPart && nextPart) return `${redoPart} + ${nextPart}`;
  if (nextPart) return nextPart;
  const subjects = [...new Set(redos.flatMap((r) => rowOf(r)?.subjectName ?? []))];
  return redoPart && subjects.length === 1
    ? `${redoPart} (${subjectDisplayName(subjects[0])})`
    : redoPart;
}
