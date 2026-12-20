import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import Glow, { type GlowTone } from './Glow';
import { useTopInset } from './insets';
import { Text } from './Text';
import { useTheme } from '../../context/ThemeContext';

type ScreenProps = {
  /** Colour behind the top; left out = plain white. */
  glow?: GlowTone;
  scrollRef?: React.Ref<ScrollView>;
  /** Stays put above the scrolling part (TopBar). */
  top?: React.ReactNode;
  children?: React.ReactNode;
};

/** A tab screen: glow under the status bar, then everything in one scroll. */
export function Screen({ glow, scrollRef, top, children }: ScreenProps) {
  const { theme } = useTheme();
  const inset = useTopInset();
  return (
    <View style={[styles.fill, { backgroundColor: theme.colors.screenBg, paddingTop: inset }]}>
      {glow && <Glow tone={glow} />}
      {top}
      <ScrollView
        ref={scrollRef}
        style={styles.fill}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </View>
  );
}

export function ScreenTitle({
  children,
  sub,
  right,
}: {
  children: React.ReactNode;
  sub?: string | null;
  /** One small control, level with the title (HelpButton). */
  right?: React.ReactNode;
}) {
  const { theme } = useTheme();
  const words = (
    <View style={[styles.titleBox, !!right && styles.fill]}>
      <Text
        accessibilityRole="header"
        style={[styles.title, { color: theme.colors.textPrimary }]}
        maxFontSizeMultiplier={1.6}
      >
        {children}
      </Text>
      {!!sub && <Text style={[styles.titleSub, { color: theme.colors.textSecondary }]}>{sub}</Text>}
    </View>
  );
  if (!right) return words;
  return (
    <View style={styles.titleRow}>
      {words}
      {right}
    </View>
  );
}

/** Round ? at the top right of a screen. */
export function HelpButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="help" size={22} color={theme.colors.textPrimary} />
    </Pressable>
  );
}

/** Round back button, centred title, and room for one small control on the right. */
export function TopBar({
  title,
  onBack,
  backLabel = 'Back',
  children,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  children?: React.ReactNode;
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.topBar}>
      <View style={styles.side}>
        <Pressable
          onPress={onBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={theme.colors.textPrimary} />
        </Pressable>
      </View>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={[styles.topTitle, { color: theme.colors.textPrimary }]}
      >
        {title}
      </Text>
      <View style={[styles.side, styles.sideRight]}>{children}</View>
    </View>
  );
}

/** "Maths" + an optional link at the end of the line. */
export function SectionHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={styles.section}>
      <Text
        accessibilityRole="header"
        style={[styles.sectionTitle, { color: theme.colors.textPrimary }]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

export function GoIcon({ color, size = 18 }: { color?: string; size?: number }) {
  const { theme } = useTheme();
  return <Ionicons name="chevron-forward" size={size} color={color ?? theme.colors.textMuted} />;
}

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/** One tappable line in its own card: icon, title, small line, arrow. */
export function RowCard({
  icon,
  title,
  body,
  onPress,
  hint,
}: {
  icon?: IoniconName;
  title: string;
  body?: string;
  onPress: () => void;
  hint?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: c.cardBg, borderRadius: theme.radii.card },
        pressed && { opacity: 0.7 },
      ]}
    >
      {icon && <Ionicons name={icon} size={22} color={c.accent} />}
      <View style={styles.fill}>
        <Text style={[styles.rowTitle, { color: c.textPrimary }]}>{title}</Text>
        {!!body && <Text style={[styles.rowBody, { color: c.textSecondary }]}>{body}</Text>}
      </View>
      <GoIcon />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /** Room under the last card for the raised + and the log toast. */
  content: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 96 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titleBox: { marginBottom: 16 },
  title: { fontSize: 29, lineHeight: 35, fontWeight: '800', letterSpacing: -0.6 },
  titleSub: { fontSize: 15, lineHeight: 21, fontWeight: '500', marginTop: 3 },

  topBar: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 14 },
  side: { width: 92, flexDirection: 'row' },
  sideRight: { justifyContent: 'flex-end' },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.65)',
  },
  topTitle: { flex: 1, textAlign: 'center', fontSize: 18, fontWeight: '700' },

  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 22,
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  sectionTitle: { flexShrink: 1, fontSize: 18, lineHeight: 23, fontWeight: '700' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginTop: 10,
  },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  rowBody: { fontSize: 13, lineHeight: 18, marginTop: 2 },
});
