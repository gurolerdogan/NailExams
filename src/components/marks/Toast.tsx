import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PLUS_LIFT, TAB_BAR_HEIGHT } from '../../navigation/tabBarMetrics';
import { useTheme } from '../../context/ThemeContext';
import { TOAST_COPY } from '../../constants/marksCopy';
import { FIXED_SCALE, MText } from './ui';

export type ToastMessage = {
  text: string;
  /** Offers Undo. Returns what to say once it's done (null = nothing). */
  onUndo?: () => Promise<string | null>;
};

const SHOW_MS = 4000;
const SHOW_WITH_UNDO_MS = 7000;
const FADE_MS = 180;

type Props = {
  toast: ToastMessage;
  aboveTabBar: boolean;
  onReplace: (toast: ToastMessage | null) => void;
};

/**
 * A line at the bottom, not a celebration. The host remounts it for each message.
 *
 * It hides itself with one native-driver animation rather than a timer: on this React Native a
 * state change from a timer may not reach the screen until the next touch (see CLAUDE.md, session
 * timer). Undo also checks the clock, so a tap on a toast that has faded can't undo anything.
 */
export default function Toast({ toast, aboveTabBar, onReplace }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const replace = useRef(onReplace);
  const used = useRef(false);
  const showFor = toast.onUndo ? SHOW_WITH_UNDO_MS : SHOW_MS;
  const [endsAt] = useState(() => Date.now() + FADE_MS + showFor);

  useEffect(() => {
    replace.current = onReplace;
  });
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(toast.text);
    const run = Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: FADE_MS, useNativeDriver: true }),
      Animated.delay(showFor),
      Animated.timing(opacity, { toValue: 0, duration: FADE_MS, useNativeDriver: true }),
    ]);
    run.start(({ finished }) => {
      if (finished) replace.current(null);
    });
    return () => run.stop();
  }, [opacity, showFor, toast.text]);

  const undo = async () => {
    if (!toast.onUndo || used.current) return;
    used.current = true;
    if (Date.now() > endsAt) {
      onReplace(null);
      return;
    }
    try {
      const text = await toast.onUndo();
      replace.current(text ? { text } : null);
    } catch {
      replace.current({ text: TOAST_COPY.failed });
    }
  };

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.place,
        { opacity, bottom: insets.bottom + 12 + (aboveTabBar ? TAB_BAR_HEIGHT + PLUS_LIFT : 0) },
      ]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.toast,
          {
            backgroundColor: theme.colors.profileCardBg,
            borderColor: theme.colors.cardBorder,
            borderRadius: theme.radii.card,
          },
        ]}
      >
        <MText
          maxFontSizeMultiplier={1.6}
          style={[styles.text, { color: theme.colors.profileCardText }]}
        >
          {toast.text}
        </MText>
        {toast.onUndo && (
          <Pressable
            onPress={() => void undo()}
            hitSlop={8}
            style={styles.undo}
            accessibilityRole="button"
            accessibilityLabel={TOAST_COPY.undo}
          >
            <MText
              bold
              maxFontSizeMultiplier={FIXED_SCALE}
              style={[styles.undoText, { color: theme.colors.profileCardText }]}
            >
              {TOAST_COPY.undo}
            </MText>
          </Pressable>
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 12, right: 12 },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingLeft: 16,
    paddingRight: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, fontSize: 14, lineHeight: 19, paddingVertical: 10 },
  undo: { minHeight: 44, minWidth: 56, alignItems: 'center', justifyContent: 'center' },
  undoText: { fontSize: 15, textDecorationLine: 'underline' },
});
