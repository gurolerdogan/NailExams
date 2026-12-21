import React from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '../ui/Text';
import StepBars from '../ui/StepBars';
import { useTheme } from '../../context/ThemeContext';
import { READY_COPY as COPY } from '../../constants/readinessCopy';
import { paperShortLabel } from '../../data/paperMap';
import { subjectDisplayName } from '../../utils/subjectDisplay';
import type { PaperMarks } from '../../utils/marksReadiness';

/** The exam that comes next, big: five bars, the %, and how long is left. Opens that paper. */
export default function ReadyHero({ row, onPress }: { row: PaperMarks; onPress: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const name = subjectDisplayName(row.subjectName);
  const short = paperShortLabel(row.paper);
  const shown = row.state === 'shown' && row.percent != null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={COPY.barA11y(name, row.paper.name, COPY.barStateA11y(row), row.daysUntil)}
      style={styles.hero}
    >
      <StepBars percent={shown ? row.percent : null} width={206} height={112} />
      <Text maxFontSizeMultiplier={1.4} style={[styles.big, { color: c.textPrimary }]}>
        {shown ? `${row.percent}%` : COPY.heroMarks(row.marksToShow)}
      </Text>
      <Text style={[styles.sub, { color: c.textSecondary }]}>
        {shown
          ? COPY.heroReady(name, short, row.daysUntil)
          : COPY.heroToSee(name, short, row.daysUntil)}
      </Text>
      {shown && row.tried != null && (
        <Text style={[styles.sub, styles.tried, { color: c.textPrimary }]}>
          {COPY.tried(row.tried)}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingTop: 4, paddingBottom: 18 },
  big: { fontSize: 42, lineHeight: 50, fontWeight: '800', letterSpacing: -1, marginTop: 8 },
  tried: { marginTop: 4 },
  sub: { fontSize: 15, lineHeight: 20, fontWeight: '500', textAlign: 'center' },
});
