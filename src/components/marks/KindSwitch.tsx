import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { FIXED_SCALE, MText } from './ui';

type Props = {
  whole: boolean;
  onChange: (whole: boolean) => void;
};

/** Some questions or the whole paper: both choices in sight, each with what it means. */
export default function KindSwitch({ whole, onChange }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const half = (isWhole: boolean, title: string, sub: string, a11yLabel: string) => {
    const on = whole === isWhole;
    const color = on ? c.buttonPrimaryText : c.textPrimary;
    return (
      <Pressable
        onPress={() => !on && onChange(isWhole)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={a11yLabel}
        style={[
          styles.half,
          { borderRadius: theme.radii.input },
          on && { backgroundColor: c.buttonPrimaryBg },
        ]}
      >
        <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={[styles.title, { color }]}>
          {title}
        </MText>
        <MText maxFontSizeMultiplier={FIXED_SCALE} style={[styles.sub, { color }]}>
          {sub}
        </MText>
      </Pressable>
    );
  };
  return (
    <View
      style={[
        styles.row,
        { backgroundColor: c.pillSwitcherBg, borderRadius: theme.radii.input + 3 },
      ]}
    >
      {half(false, COPY.someQuestions, COPY.someQuestionsSub, COPY.someQuestionsA11y)}
      {half(true, COPY.wholePaper, COPY.wholePaperSub, COPY.wholePaperA11y)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: 3 },
  half: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 6,
    paddingVertical: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 15, lineHeight: 19 },
  sub: { fontSize: 12, lineHeight: 16, textAlign: 'center', opacity: 0.85 },
});
