import React from 'react';
import { StyleSheet, View } from 'react-native';

import { LOG_COPY as COPY } from '../../constants/marksCopy';
import QuestionCells from './QuestionCells';
import { MText } from './ui';

type Props = {
  /** Marks for Q1, Q2 … of this sitting. */
  worth: readonly number[];
  picked: readonly number[];
  onToggle: (q: number) => void;
};

/** The paper's own questions with what each is worth: tick the ones you did. */
export default function QuestionGrid({ worth, picked, onToggle }: Props) {
  const total = picked.reduce((n, q) => n + worth[q - 1], 0);
  return (
    <View>
      <MText tone="secondary" style={styles.lead} accessibilityLiveRegion="polite">
        {picked.length > 0
          ? COPY.questionsPicked(picked.length, worth.length, total)
          : COPY.questionsPick(worth.length)}
      </MText>
      <QuestionCells
        role="checkbox"
        cells={worth.map((marks, i) => ({
          q: String(i + 1),
          sub: COPY.questionWorth(marks),
          on: picked.includes(i + 1),
          a11yLabel: COPY.questionPickA11y(i + 1, marks),
        }))}
        onPress={(q) => onToggle(Number(q))}
      />
    </View>
  );
}

const styles = StyleSheet.create({ lead: { fontSize: 15, marginTop: 8, marginBottom: 6 } });
