import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

import { useAuth } from '../../context/AuthContext';
import { loadMarksModel } from '../../services/marks/loadMarksModel';
import { onMarksChanged } from '../../services/storage/marksStorage';
import { ensureToday, type TodayWeekView } from '../../services/today/todayService';
import type { MarksModel, PaperMarks } from '../../utils/marksReadiness';
import type { Subject } from '../../types/models';

export type SubjectMarks = { subject: Subject; paletteIdx: number; rows: PaperMarks[] };

/**
 * The marks model for the focused screen: reloaded on focus, when the app comes back to the front,
 * and after every log, redo, edit or delete. `withToday` also makes (or loads) today's list.
 */
export function useMarks(options: { withToday?: boolean } = {}) {
  const { withToday = false } = options;
  const { profile, subjects, refreshUserData } = useAuth();
  const [model, setModel] = useState<MarksModel | null>(null);
  const [today, setToday] = useState<TodayWeekView | null>(null);
  /** Increments once per focus, after its data is in: lets screens log one view per visit. */
  const [loadCount, setLoadCount] = useState(0);
  const latest = useRef(0);

  const load = useCallback(async () => {
    const run = ++latest.current;
    await refreshUserData();
    const view = withToday ? await ensureToday() : null;
    const next = view?.model ?? (await loadMarksModel());
    if (run !== latest.current) return false; // a newer load is on its way
    setToday(view);
    setModel(next);
    return true;
  }, [refreshUserData, withToday]);

  const reload = useCallback(async () => {
    await load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      let counted = false;
      const run = () =>
        void load().then((fresh) => {
          if (!fresh || counted) return;
          counted = true;
          setLoadCount((n) => n + 1);
        });
      run();
      const offMarks = onMarksChanged(run);
      const appState = AppState.addEventListener('change', (s) => {
        if (s === 'active') run(); // may be a new day
      });
      return () => {
        offMarks();
        appState?.remove?.();
      };
    }, [load]),
  );

  useEffect(
    () => () => {
      latest.current = -1; // unmounted: drop whatever is still loading
    },
    [],
  );

  const bySubject = useMemo<SubjectMarks[]>(
    () =>
      subjects.map((subject, i) => ({
        subject,
        paletteIdx: i,
        rows: model ? model.papers.filter((p) => p.subjectId === subject.id) : [],
      })),
    [subjects, model],
  );

  return {
    profile,
    subjects,
    model,
    today,
    /** For screens that get a newer view from an action ("Not now"). */
    setToday,
    bySubject,
    loaded: model !== null,
    loadCount,
    reload,
  };
}
