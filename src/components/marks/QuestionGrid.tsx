import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { FIXED_SCALE, MText } from './ui';

type Props = {
  /** Marks for Q1, Q2 … of this sitting. */
  worth: readonly number[];
  picked: readonly number[];
  onToggle: (q: number) => void;
};

/** The paper's own questions with what each is worth: tick the ones you did. */
export default function QuestionGrid({ worth, picked, onToggle }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const total = picked.reduce((n, q) => n + worth[q - 1], 0);

  return (
    <View>
      <MText tone="secondary" style={styles.lead} accessibilityLiveRegion="polite">
        {picked.length > 0 ? COPY.questionsPicked(picked.length, total) : COPY.questionsPick}
      </MText>
      <View style={styles.grid}>
        {worth.map((marks, i) => {
          const q = i + 1;
          const on = picked.includes(q);
          const color = on ? c.buttonPrimaryText : c.inputText;
          return (
            <Pressable
              key={q}
              onPress={() => onToggle(q)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={COPY.questionPickA11y(q, marks)}
              style={({ pressed }) => [
                styles.cell,
                {
                  borderRadius: theme.radii.input,
                  backgroundColor: on ? c.buttonPrimaryBg : c.inputBg,
                  borderColor: on ? c.buttonPrimaryBg : c.inputBorder,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={[styles.q, { color }]}>
                {COPY.question(String(q))}
              </MText>
              <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.worth, { color }]}>
                {COPY.questionWorth(marks)}
              </MText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { fontSize: 13, marginTop: 8, marginBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cell: {
    minWidth: 62,
    minHeight: 46,
    paddingHorizontal: 6,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  q: { fontSize: 15 },
  worth: { fontSize: 11, opacity: 0.85 },
});
