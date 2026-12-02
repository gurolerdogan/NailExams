import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';

import { useAuth } from '../../context/AuthContext';
import { loadTopics } from '../../services/storage/nailexamsStorage';
import { toISODate } from '../../utils/examDates';
import { subjectReadiness, type PaperReadiness } from '../../utils/readiness';
import type { Subject, Topic } from '../../types/models';

export type SubjectReadiness = {
  subject: Subject;
  paletteIdx: number;
  rows: PaperReadiness[];
  /** Any topic of the subject checked in (drives "Check in a topic to start"). */
  anyCheckedIn: boolean;
};

/**
 * Readiness for every current subject, recomputed from local topics on each focus.
 * Nothing is stored (spec: computed every time).
 */
export function useReadiness() {
  const { profile, subjects, refreshUserData } = useAuth();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [loaded, setLoaded] = useState(false);
  /** Increments after every completed reload (one per focus): lets screens log once per view. */
  const [loadCount, setLoadCount] = useState(0);
  const [todayISO, setTodayISO] = useState(() => toISODate(new Date()));

  const reload = useCallback(async () => {
    await refreshUserData();
    setTopics(await loadTopics());
    setTodayISO(toISODate(new Date()));
    setLoaded(true);
    setLoadCount((n) => n + 1);
  }, [refreshUserData]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const bySubject = useMemo<SubjectReadiness[]>(
    () =>
      subjects.map((subject, i) => {
        const rows = subjectReadiness({
          subject,
          topics,
          examDates: profile?.examDates,
          hiddenPaperIds: profile?.hiddenPaperIds,
          todayISO,
        });
        return {
          subject,
          paletteIdx: i,
          rows,
          anyCheckedIn: topics.some((t) => t.subjectId === subject.id && (t.confidence ?? 0) > 0),
        };
      }),
    [subjects, topics, profile, todayISO],
  );

  const allRows = useMemo(() => bySubject.flatMap((s) => s.rows), [bySubject]);

  return { profile, subjects, topics, bySubject, allRows, todayISO, loaded, loadCount, reload };
}
