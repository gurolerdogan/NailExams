import { loadProfile, loadSubjects, loadTopics } from '../storage/nailexamsStorage';
import { loadMarks, loadRedoItems } from '../storage/marksStorage';
import { loadBlurts } from '../storage/blurtStorage';
import { toISODate } from '../../utils/examDates';
import { buildMarksModel, type MarksModel } from '../../utils/marksReadiness';

/** Loads everything from the device and builds the model. Call on focus and after every change. */
export async function loadMarksModel(now: Date = new Date()): Promise<MarksModel> {
  const [profile, subjects, topics, entries, redoItems, blurts] = await Promise.all([
    loadProfile(),
    loadSubjects(),
    loadTopics(),
    loadMarks(),
    loadRedoItems(),
    loadBlurts(),
  ]);
  return buildMarksModel({
    subjects,
    topics,
    entries,
    redoItems,
    blurts,
    examDates: profile?.examDates,
    hiddenPaperIds: profile?.hiddenPaperIds,
    todayISO: toISODate(now),
  });
}
