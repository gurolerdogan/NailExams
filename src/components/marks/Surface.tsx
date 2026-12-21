import React, { useEffect, useRef } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../../context/ThemeContext';
import { LOG_COPY } from '../../constants/marksCopy';

const SLIDE_MS = 180;
/** Small phones: the questions need the room more than the screen behind does. */
const MAX_SHEET_SHORT = 0.97;
const MAX_SHEET = 0.92;
const TALL_SHEET = 0.92;

type Props = {
  /** content = as tall as needed · tall = fixed 92% · full = the whole screen. */
  size: 'content' | 'tall' | 'full';
  onClose: () => void;
  /** Is there at once, no slide. The tour measures its controls, and on iOS a view that slid in natively
   * still measures where it started: below the screen. */
  still?: boolean;
  children: React.ReactNode;
};

/**
 * Bottom sheet / full page drawn over the tabs as a plain view, not a Modal. iOS refuses to present
 * a Modal while another one is closing, and these open straight from sheets that are. It also keeps
 * the student on the tab they came from.
 */
export default function Surface({ size, onClose, still = false, children }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const slide = useRef(new Animated.Value(still ? 0 : height)).current;
  const close = useRef(onClose);

  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!still) {
      Animated.timing(slide, {
        toValue: 0,
        duration: SLIDE_MS,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close.current();
      return true;
    });
    return () => back.remove();
  }, [slide, still]);

  const full = size === 'full';
  const room = height - insets.top;
  return (
    <View
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal
      onAccessibilityEscape={onClose}
      testID="marks-surface"
    >
      <Pressable
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={LOG_COPY.close}
      />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.avoid}
        pointerEvents="box-none"
      >
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.sheetBg,
              paddingBottom: Math.max(insets.bottom, 12),
              transform: [{ translateY: slide }],
            },
            full
              ? { flex: 1, paddingTop: insets.top + 4 }
              : [
                  styles.rounded,
                  {
                    maxHeight:
                      room * (height < 600 ? 1 : height < 700 ? MAX_SHEET_SHORT : MAX_SHEET),
                  },
                ],
            size === 'tall' && { height: room * TALL_SHEET },
          ]}
        >
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  avoid: { flex: 1, justifyContent: 'flex-end' },
  sheet: { paddingHorizontal: 18, paddingTop: 12, flexShrink: 1 },
  rounded: { borderTopLeftRadius: 28, borderTopRightRadius: 28 },
});
