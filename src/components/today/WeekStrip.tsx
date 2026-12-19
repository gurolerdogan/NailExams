import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { Text } from '../ui/Text';
import { useTheme } from '../../context/ThemeContext';
import { TODAY_COPY as COPY } from '../../constants/todayCopy';
import { weekStartOf } from '../../utils/weeklyCard';
import { toISODate } from '../../utils/examDates';
import type { MarksModel } from '../../utils/marksReadiness';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Days this week (Mon–Sun) with a log or a redo try, as 'YYYY-MM-DD'. */
export function workedDays(model: Pick<MarksModel, 'entries' | 'redoItems'>): Set<string> {
  return new Set(
    [
      ...model.entries.map((e) => e.ts),
      ...model.redoItems.flatMap((r) => r.tries.map((t) => t.ts)),
    ].map((ts) => toISODate(new Date(ts))),
  );
}

/**
 * This week at a glance. A day without work looks the same whether it was a rest day, a missed day
 * or hasn't come yet: nothing here tells a student off (Children's Code).
 */
export default function WeekStrip({ model }: { model: MarksModel }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const worked = workedDays(model);
  const start = weekStartOf(new Date(`${model.todayISO}T12:00:00`));
  const days = DAYS.map((letter, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const iso = toISODate(d);
    return { letter, iso, done: worked.has(iso), today: iso === model.todayISO };
  });
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={COPY.weekA11y(days.filter((d) => d.done).length)}
    >
      {days.map((d) => (
        <View key={d.iso} style={styles.day}>
          <Text
            maxFontSizeMultiplier={1.3}
            style={[styles.letter, { color: d.today ? c.textPrimary : c.textSecondary }]}
          >
            {d.letter}
          </Text>
          <View
            style={[
              styles.box,
              d.done && { backgroundColor: c.accentSecondary, borderColor: c.accentSecondary },
              d.today && { borderColor: c.textPrimary },
            ]}
          >
            {d.done && <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, marginBottom: 18 },
  day: { flex: 1, alignItems: 'center', gap: 5 },
  letter: { fontSize: 13, fontWeight: '600' },
  box: {
    width: '100%',
    maxWidth: 46,
    height: 38,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#DCE5D4',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
});
