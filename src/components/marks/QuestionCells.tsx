import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { FIXED_SCALE, MText } from './ui';

export const PER_ROW = 5;

export type QuestionCell = {
  /** "4", "6b" */
  q: string;
  /** Under the number: "9 marks", "−4". */
  sub?: string;
  on: boolean;
  a11yLabel: string;
};

type Props = {
  cells: QuestionCell[];
  onPress: (q: string) => void;
  /** Ticks (did it or not) or buttons (opens something). */
  role: 'checkbox' | 'button';
  /** Last cell: a question that isn't in the list. */
  onOther?: () => void;
};

/** The paper's questions, five to a row. */
export default function QuestionCells({ cells, onPress, role, onOther }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const count = cells.length + (onOther ? 1 : 0);
  const cell = (cur: QuestionCell & { text: string }, press: () => void) => {
    const color = cur.on ? c.buttonPrimaryText : c.inputText;
    return (
      <Pressable
        key={cur.text}
        onPress={press}
        accessibilityRole={role}
        accessibilityState={role === 'checkbox' ? { checked: cur.on } : { selected: cur.on }}
        accessibilityLabel={cur.a11yLabel}
        style={({ pressed }) => [
          styles.cell,
          styles.box,
          {
            borderRadius: theme.radii.input,
            backgroundColor: cur.on ? c.buttonPrimaryBg : c.inputBg,
          },
          pressed && { opacity: 0.7 },
        ]}
      >
        <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={[styles.q, { color }]}>
          {cur.text}
        </MText>
        {!!cur.sub && (
          <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.sub, { color }]}>
            {cur.sub}
          </MText>
        )}
      </Pressable>
    );
  };
  return (
    <View style={styles.grid}>
      {cells.map((x) => cell({ ...x, text: COPY.question(x.q) }, () => onPress(x.q)))}
      {onOther &&
        cell(
          { q: '', on: false, a11yLabel: COPY.otherQuestionA11y, text: COPY.otherQuestion },
          onOther,
        )}
      {/* Keeps the last row's cells as wide as the rest. */}
      {Array.from({ length: (PER_ROW - (count % PER_ROW)) % PER_ROW }, (_, i) => (
        <View key={`gap${i}`} style={styles.cell} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: { flexGrow: 1, flexBasis: '18%', paddingHorizontal: 2 },
  box: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  q: { fontSize: 16 },
  sub: { fontSize: 11, opacity: 0.85 },
});
