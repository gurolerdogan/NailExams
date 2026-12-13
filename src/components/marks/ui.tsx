import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '../../context/ThemeContext';
import type { Theme } from '../../themes';

/** Controls in a fixed footer can't grow without limit on a small phone; the rest of the text can. */
export const FIXED_SCALE = 1.3;

export const errorColor = (theme: Theme) => (theme.dark ? '#FF8A80' : '#B42318');

type Tone = 'primary' | 'secondary' | 'error';

/** Theme font and colour. `secondary` is used for hints: textMuted is too faint to read on white. */
export function MText({
  tone = 'primary',
  bold,
  style,
  ...rest
}: TextProps & { tone?: Tone; bold?: boolean }) {
  const { theme } = useTheme();
  const color =
    tone === 'error'
      ? errorColor(theme)
      : tone === 'secondary'
        ? theme.colors.textSecondary
        : theme.colors.textPrimary;
  const base: TextStyle = {
    color,
    fontSize: 15,
    fontFamily: bold ? theme.fonts.heading : theme.fonts.body,
    fontWeight: bold ? '700' : '500',
  };
  return <Text style={[base, style]} {...rest} />;
}

type ButtonProps = {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'text';
  /** Looks inactive but still reacts, so a tap can explain what is missing. */
  dimmed?: boolean;
  a11yLabel?: string;
  a11yHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  dimmed,
  a11yLabel,
  a11yHint,
  style,
}: ButtonProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const box: ViewStyle =
    kind === 'primary'
      ? { backgroundColor: c.buttonPrimaryBg, borderColor: c.buttonPrimaryBg }
      : kind === 'outline'
        ? { backgroundColor: 'transparent', borderColor: c.textSecondary }
        : { borderColor: 'transparent' };
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel ?? label}
      accessibilityHint={a11yHint}
      style={({ pressed }) => [
        styles.button,
        { borderRadius: theme.radii.button },
        box,
        (dimmed || pressed) && { opacity: dimmed ? 0.45 : 0.7 },
        style,
      ]}
    >
      <MText
        bold
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        maxFontSizeMultiplier={FIXED_SCALE}
        style={[
          styles.buttonText,
          { color: kind === 'primary' ? c.buttonPrimaryText : c.textPrimary },
        ]}
      >
        {label}
      </MText>
    </Pressable>
  );
}

type ChipProps = {
  label: string;
  selected?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  onLayout?: PressableProps['onLayout'];
  a11yLabel?: string;
  a11yHint?: string;
  style?: StyleProp<ViewStyle>;
};

export function Chip({
  label,
  selected = false,
  onPress,
  onLongPress,
  onLayout,
  a11yLabel,
  a11yHint,
  style,
}: ChipProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      onLayout={onLayout}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={a11yLabel ?? label}
      accessibilityHint={a11yHint}
      style={({ pressed }) => [
        styles.chip,
        {
          borderRadius: theme.radii.pill,
          backgroundColor: selected ? c.buttonPrimaryBg : c.inputBg,
          borderColor: selected ? c.buttonPrimaryBg : c.inputBorder,
        },
        pressed && { opacity: 0.7 },
        style,
      ]}
    >
      <MText style={[styles.chipText, { color: selected ? c.buttonPrimaryText : c.inputText }]}>
        {label}
      </MText>
    </Pressable>
  );
}

/** Title row: back (optional), title, an extra control (optional), close. */
export function Header({
  title,
  onBack,
  backLabel,
  onClose,
  closeLabel,
  children,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
  onClose?: () => void;
  closeLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.header}>
      {onBack && (
        <Pressable
          onPress={onBack}
          hitSlop={6}
          style={styles.headerIcon}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
        >
          <MText bold maxFontSizeMultiplier={FIXED_SCALE} style={styles.headerGlyph}>
            ‹
          </MText>
        </Pressable>
      )}
      <MText
        bold
        accessibilityRole="header"
        numberOfLines={2}
        maxFontSizeMultiplier={FIXED_SCALE}
        style={styles.headerTitle}
      >
        {title}
      </MText>
      {children}
      {onClose && (
        <Pressable
          onPress={onClose}
          hitSlop={6}
          style={styles.headerIcon}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
        >
          <MText maxFontSizeMultiplier={FIXED_SCALE} style={styles.headerClose}>
            ✕
          </MText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 50,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16 },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { fontSize: 14 },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6 },
  headerIcon: { minWidth: 36, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  headerGlyph: { fontSize: 28, lineHeight: 32 },
  headerClose: { fontSize: 18 },
  headerTitle: { flex: 1, fontSize: 18 },
});
