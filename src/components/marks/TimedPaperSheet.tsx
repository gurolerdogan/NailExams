import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY, SOURCE_LABEL, TIMED_PICK_COPY as COPY } from '../../constants/marksCopy';
import type { Paper } from '../../data/paperMap';
import { loadMarks } from '../../services/storage/marksStorage';
import { toISODate } from '../../utils/examDates';
import { seriesLabel, seriesOptions, suggestSeries } from '../../utils/series';
import { useBottomInset } from '../ui/insets';
import { Button, Chip, Header, MText } from './ui';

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
          <Header title={LOG_COPY.pickerTitle} onClose={onClose} closeLabel={LOG_COPY.close} />
          <ScrollView style={styles.body}>
            <MText tone="secondary">{COPY.sub(title)}</MText>
            {years.length > 0 && (
              <View style={styles.wrap}>
                {years.map((s) => (
                  <Chip
                    key={s}
                    label={done.has(s) ? COPY.done(seriesLabel(s)) : seriesLabel(s)}
                    selected={pick.series === s}
                    onPress={() => setPicked({ series: s })}
                  />
                ))}
              </View>
            )}
            <MText tone="secondary" style={styles.other}>
              {COPY.other}
            </MText>
            <View style={styles.wrap}>
              {(['specimen', 'mock'] as const).map((s) => (
                <Chip
                  key={s}
                  label={SOURCE_LABEL[s]}
                  selected={pick.source === s}
                  onPress={() => setPicked({ source: s })}
                />
              ))}
            </View>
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
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  other: { marginTop: 18 },
  cta: { marginTop: 14 },
});
