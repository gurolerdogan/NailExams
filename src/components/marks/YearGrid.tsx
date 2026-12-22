import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, SOURCE_LABEL, TIMED_PICK_COPY } from '../../constants/marksCopy';
import type { Paper } from '../../data/paperMap';
import { paperPdfSeries } from '../../data/pastPaperLinks';
import type { EvidenceSource } from '../../types/marks';
import { seriesLabel, seriesOptions } from '../../utils/series';
import { Chip, FIXED_SCALE, MText } from './ui';

type Props<S extends EvidenceSource> = {
  paper: Paper;
  todayISO: string;
  source: EvidenceSource;
  series?: string;
  /** Papers without a year to offer. */
  others: readonly S[];
  /** Years to mark as done. */
  done?: ReadonlySet<string>;
  onYear: (series: string) => void;
  onOther: (source: S) => void;
};

/**
 * Every year at once, newest first: used for a log and for a timed paper. Years we can't open the
 * paper for wait behind "Other years" (all of them show when we can't open any).
 */
export default function YearGrid<S extends EvidenceSource>({
  paper,
  todayISO,
  source,
  series,
  others,
  done,
  onYear,
  onOther,
}: Props<S>) {
  const { theme } = useTheme();
  const c = theme.colors;
  const all = seriesOptions(paper, todayISO);
  const ours = paperPdfSeries(paper.id);
  const main = ours ? all.filter((y) => ours.includes(y)) : all;
  const rest = all.filter((y) => !main.includes(y));
  const picked = source === 'past_paper' ? series : undefined;
  const [open, setOpen] = useState(!!picked && rest.includes(picked));

  const years = (list: string[]) => (
    <View style={styles.grid}>
      {list.map((y) => {
        const on = picked === y;
        const color = on ? c.buttonPrimaryText : c.inputText;
        const sat = done?.has(y);
        const label = seriesLabel(y);
        return (
          <Pressable
            key={y}
            onPress={() => onYear(y)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={sat ? `${label}, ${TIMED_PICK_COPY.done}` : label}
            style={({ pressed }) => [
              styles.year,
              {
                borderRadius: theme.radii.input,
                backgroundColor: on ? c.buttonPrimaryBg : c.inputBg,
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={[styles.text, { color }]}>
              {label}
            </MText>
            {sat && (
              <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.done, { color }]}>
                {TIMED_PICK_COPY.done}
              </MText>
            )}
          </Pressable>
        );
      })}
      {Array.from({ length: (3 - (list.length % 3)) % 3 }, (_, i) => (
        <View key={`gap${i}`} style={styles.gap} />
      ))}
    </View>
  );

  return (
    <View>
      {main.length > 0 && years(main)}
      <View style={styles.wrap}>
        {others.map((o) => (
          <Chip
            key={o}
            label={SOURCE_LABEL[o as Exclude<EvidenceSource, 'past_paper'>]}
            selected={source === o}
            onPress={() => onOther(o)}
          />
        ))}
        {rest.length > 0 && !open && <Chip label={COPY.otherYears} onPress={() => setOpen(true)} />}
      </View>
      {open && rest.length > 0 && years(rest)}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  year: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gap: { flexGrow: 1, flexBasis: '30%' },
  text: { fontSize: 15 },
  done: { fontSize: 11, opacity: 0.85 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 },
});
