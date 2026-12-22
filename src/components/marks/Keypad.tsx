import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY as COPY } from '../../constants/marksCopy';
import { FIXED_SCALE, MText } from './ui';

const MAX_DIGITS = 3;

/** One number typed on the keypad. `fresh` = just focused: the first digit replaces what's there. */
export type KeypadKey = number | 'del';

export function applyKey(value: string, key: KeypadKey, fresh: boolean): string {
  if (key === 'del') return fresh ? '' : value.slice(0, -1);
  const next = fresh || value === '0' ? String(key) : value + key;
  return next.length > MAX_DIGITS ? value : next;
}

type KeypadProps = {
  onKey: (key: KeypadKey) => void;
  /** The key after 0: "→" or "All 33". Left out when it would do nothing. */
  extra?: { label: string; a11yLabel: string; onPress: () => void };
};

const ROWS: (number | 'del' | 'extra')[][] = [
  [1, 2, 3],
  [4, 5, 6],
  [7, 8, 9],
  ['del', 0, 'extra'],
];

export default function Keypad({ onKey, extra }: KeypadProps) {
  const { theme } = useTheme();
  const { height } = useWindowDimensions();
  const c = theme.colors;
  const keyHeight = height < 600 ? 36 : height < 700 ? 44 : 52;

  return (
    <View style={styles.pad}>
      {ROWS.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map((k) => {
            if (k === 'extra' && !extra) return <View key={k} style={styles.key} />;
            const special = typeof k === 'string';
            return (
              <Pressable
                key={k}
                onPress={() => (k === 'extra' ? extra?.onPress() : onKey(k))}
                accessibilityRole="button"
                accessibilityLabel={
                  k === 'del' ? COPY.deleteKey : k === 'extra' ? extra?.a11yLabel : String(k)
                }
                style={({ pressed }) => [
                  styles.key,
                  {
                    height: keyHeight,
                    borderRadius: theme.radii.input,
                    backgroundColor: special ? c.pillSwitcherBg : c.inputBg,
                  },
                  pressed && { backgroundColor: c.inputBorder },
                ]}
              >
                <MText
                  bold
                  maxFontSizeMultiplier={FIXED_SCALE}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[
                    styles.keyText,
                    k === 'extra' && extra!.label.length > 1 && styles.keyWord,
                    { color: c.inputText },
                  ]}
                >
                  {k === 'del' ? '⌫' : k === 'extra' ? extra!.label : k}
                </MText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

type FieldProps = {
  value: string;
  caption: string;
  a11yLabel: string;
  active: boolean;
  onPress: () => void;
};

/** A tappable number the keypad writes into. */
export function NumberField({ value, caption, a11yLabel, active, onPress }: FieldProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      accessibilityState={{ selected: active }}
      style={[
        styles.field,
        {
          borderRadius: theme.radii.input,
          backgroundColor: c.inputBg,
          borderColor: active ? c.textPrimary : c.inputBorder,
        },
        active && styles.fieldActive,
      ]}
    >
      <MText
        tone="secondary"
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={FIXED_SCALE}
        style={styles.fieldCaption}
      >
        {caption}
      </MText>
      <MText
        bold
        maxFontSizeMultiplier={FIXED_SCALE}
        style={[styles.fieldValue, { color: value ? c.inputText : c.textSecondary }]}
      >
        {value || '–'}
      </MText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { gap: 6 },
  row: { flexDirection: 'row', gap: 6 },
  key: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: { fontSize: 24 },
  keyWord: { fontSize: 18 },
  field: {
    flex: 1,
    borderWidth: 1,
    margin: 1,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldActive: { borderWidth: 2, margin: 0 },
  fieldCaption: { fontSize: 13 },
  fieldValue: { fontSize: 26, lineHeight: 32 },
});
