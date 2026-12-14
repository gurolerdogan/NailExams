import React from 'react';
import { StyleSheet, View } from 'react-native';

import { REASON_LABEL } from '../../constants/marksCopy';
import { LOST_REASONS, type LostReason } from '../../types/marks';
import { Chip } from './ui';

type Props = {
  value?: LostReason;
  /** For VoiceOver, when several topics are on screen. */
  topic?: string;
  onPick: (reason: LostReason) => void;
};

export default function ReasonChips({ value, topic, onPick }: Props) {
  return (
    <View style={styles.reasons}>
      {LOST_REASONS.map((r) => (
        <Chip
          key={r}
          label={REASON_LABEL[r]}
          a11yLabel={topic ? `${topic}: ${REASON_LABEL[r]}` : undefined}
          selected={value === r}
          onPress={() => onPick(r)}
          style={styles.reason}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  reason: { paddingHorizontal: 10 },
});
