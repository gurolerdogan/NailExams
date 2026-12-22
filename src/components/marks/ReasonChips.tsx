import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY, REASON_LABEL } from '../../constants/marksCopy';
import { LOST_REASONS, type LostReason } from '../../types/marks';
import { FIXED_SCALE, MText } from './ui';

const ICON: Record<LostReason, React.ComponentProps<typeof Ionicons>['name']> = {
  didnt_know: 'help-circle-outline',
  careless: 'pencil-outline',
  time: 'time-outline',
  misread: 'eye-outline',
};

type Props = {
  value?: LostReason;
  /** "Q4", "Trigonometry": which one this is about, when several are picked. */
  of?: string;
  onPick: (reason: LostReason) => void;
};

/** "What went wrong?" and its four answers, two by two. A second tap takes the answer back. */
export default function ReasonChips({ value, of, onPick }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View>
      <MText bold style={styles.question}>
        {of ? COPY.whatWentWrongOn(of) : COPY.whatWentWrong}
      </MText>
      <View style={styles.reasons}>
        {LOST_REASONS.map((r) => {
          const on = value === r;
          const color = on ? c.buttonPrimaryText : c.inputText;
          return (
            <Pressable
              key={r}
              onPress={() => onPick(r)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={of ? `${of}: ${REASON_LABEL[r]}` : REASON_LABEL[r]}
              style={({ pressed }) => [
                styles.reason,
                {
                  borderRadius: theme.radii.input,
                  backgroundColor: on ? c.buttonPrimaryBg : c.inputBg,
                },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Ionicons name={ICON[r]} size={18} color={color} />
              <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.label, { color }]}>
                {REASON_LABEL[r]}
              </MText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  question: { fontSize: 15, marginTop: 4 },
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 6 },
  reason: {
    flexGrow: 1,
    flexBasis: '47%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  label: { flex: 1, fontSize: 14, lineHeight: 18 },
});
