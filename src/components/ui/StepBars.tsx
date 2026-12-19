import React from 'react';
import { StyleSheet, View } from 'react-native';

import { STEP_COLORS } from '../../constants/palette';

type Props = {
  /** 0–100; null = no % yet, so every bar stays grey. */
  percent: number | null;
  width: number;
  height: number;
};

const FIRST = 0.36;
const STEP = 0.16;

/**
 * The five rising bars of the app icon. Each is worth 20%, filled left to right. Decorative: what it
 * says is always next to it in words, so screen readers skip it.
 */
export default function StepBars({ percent, width, height }: Props) {
  const gap = width * 0.06;
  const bar = (width - gap * 4) / 5;
  return (
    <View
      style={[styles.row, { width, height, columnGap: gap }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {STEP_COLORS.map((color, i) => {
        const fill = percent == null ? 0 : Math.max(0, Math.min(1, (percent - i * 20) / 20));
        return (
          <View
            key={color}
            style={[
              styles.track,
              {
                width: bar,
                height: height * (FIRST + STEP * i),
                borderRadius: Math.min(bar / 3, 10),
              },
            ]}
          >
            {fill > 0 && (
              <View style={{ height: `${Math.round(fill * 100)}%`, backgroundColor: color }} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  track: { backgroundColor: '#E1E6DC', overflow: 'hidden', justifyContent: 'flex-end' },
});
