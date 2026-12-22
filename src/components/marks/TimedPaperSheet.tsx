import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY } from '../../constants/marksCopy';
import type { Paper } from '../../data/paperMap';
import { loadMarks } from '../../services/storage/marksStorage';
import { toISODate } from '../../utils/examDates';
import { seriesOptions, suggestSeries } from '../../utils/series';
import { useBottomInset } from '../ui/insets';
import { Button, Header } from './ui';
import YearGrid from './YearGrid';

/** What the student is about to sit: one past-paper year, or a paper without one. */
export type TimedPick = { series?: string; source?: 'specimen' | 'mock' };

type Props = {
  subjectId: string;
  paper: Paper;
  /** "Maths P1" */
  title: string;
  /** Picked already (the timer screen); left out = the year we'd suggest next. */
  value?: TimedPick;
  cta: string;
  onPick: (pick: TimedPick) => void;
  onClose: () => void;
};

/** Which year to sit against the clock. Mount it to open it. Years already logged whole say so. */
export default function TimedPaperSheet({
  subjectId,
  paper,
  title,
  value,
  cta,
  onPick,
  onClose,
}: Props) {
  const { theme } = useTheme();
  const bottom = useBottomInset();
  const [today] = useState(() => toISODate(new Date()));
  const [done, setDone] = useState<Set<string> | null>(null);
  const [picked, setPicked] = useState<TimedPick | undefined>(value);

  useEffect(() => {
    let live = true;
    const show = (sat: string[]) => live && setDone(new Set(sat));
    loadMarks()
      .then((logs) =>
        show(
          logs.flatMap((e) =>
            e.subjectId === subjectId && e.paperId === paper.id && e.kind === 'paper' && e.series
              ? [e.series]
              : [],
          ),
        ),
      )
      .catch(() => show([]));
    return () => {
      live = false;
    };
  }, [subjectId, paper.id]);

  if (!done) return null;
  const years = seriesOptions(paper, today);
  const suggested = suggestSeries(paper, done, today) ?? years[0];
  const pick = picked ?? (suggested ? { series: suggested } : { source: 'specimen' as const });

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.fill}>
        <Pressable
          style={[StyleSheet.absoluteFill, styles.backdrop]}
          onPress={onClose}
          accessible={false}
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: theme.colors.sheetBg, paddingBottom: Math.max(bottom, 12) },
          ]}
        >
          <Header title={LOG_COPY.yearTitle(title)} onClose={onClose} closeLabel={LOG_COPY.close} />
          <ScrollView style={styles.body}>
            <YearGrid
              paper={paper}
              todayISO={today}
              source={pick.source ?? 'past_paper'}
              series={pick.series}
              others={['specimen', 'mock'] as const}
              done={done}
              onYear={(y) => setPicked({ series: y })}
              onOther={(o) => setPicked({ source: o })}
            />
          </ScrollView>
          <Button label={cta} onPress={() => onPick(pick)} style={styles.cta} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    maxHeight: '85%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 12,
  },
  body: { flexGrow: 0, flexShrink: 1 },
  cta: { marginTop: 14 },
});
