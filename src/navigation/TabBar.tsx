import React from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '../components/ui/Text';
import { useTheme } from '../context/ThemeContext';
import { READY_COPY } from '../constants/readinessCopy';
import { PLUS_LIFT, PLUS_SIZE, TAB_BAR_HEIGHT } from './tabBarMetrics';
import { openLogMarks, type LogMarksParams } from './marksLauncher';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

const ICONS: Record<string, { on: IoniconName; off: IoniconName }> = {
  Home: { on: 'stats-chart', off: 'stats-chart-outline' },
  Plan: { on: 'checkbox', off: 'checkbox-outline' },
  Practice: { on: 'library', off: 'library-outline' },
  Settings: { on: 'settings', off: 'settings-outline' },
};

/** + on a paper's own page logs that paper; anywhere else the sheet picks its usual default. */
function logParams(state: BottomTabBarProps['state']): LogMarksParams {
  const tab = state.routes[state.index];
  if (tab.name === 'Home' && getFocusedRouteNameFromRoute(tab) === 'ExamDetail') {
    const nested = tab.state?.routes[tab.state.index ?? 0];
    const p = nested?.params as { subjectId?: string; paperId?: string } | undefined;
    if (p?.subjectId && p.paperId) {
      return { entryPoint: 'exam_detail', subjectId: p.subjectId, paperId: p.paperId };
    }
  }
  return { entryPoint: tab.name === 'Plan' ? 'today' : 'ready' };
}

/** Ready · Today · (+) · Subjects · Settings. The + opens Log marks from any tab. */
export default function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const c = theme.colors;
  const focused = state.routes[state.index];
  // The timer has the whole screen.
  if (getFocusedRouteNameFromRoute(focused) === 'Session') return null;

  const tab = (route: (typeof state.routes)[number], index: number) => {
    const on = state.index === index;
    const label = descriptors[route.key].options.title ?? route.name;
    const color = on ? c.tabBarActiveTint : c.tabBarInactiveTint;
    const press = () => {
      const e = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (!on && !e.defaultPrevented) navigation.navigate(route.name, route.params);
    };
    return (
      <Pressable
        key={route.key}
        onPress={press}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
        accessibilityLabel={label}
        style={styles.tab}
      >
        <Ionicons name={ICONS[route.name]?.[on ? 'on' : 'off']} size={22} color={color} />
        <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[styles.label, { color }]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View
        style={[
          styles.bar,
          {
            height: TAB_BAR_HEIGHT + insets.bottom,
            paddingBottom: insets.bottom,
            backgroundColor: c.tabBarBg,
            borderTopColor: c.tabBarBorderTop,
          },
        ]}
      >
        {state.routes.slice(0, 2).map(tab)}
        <View style={styles.gap} />
        {state.routes.slice(2).map((r, i) => tab(r, i + 2))}
      </View>
      <View style={styles.plusRow} pointerEvents="box-none">
        <Pressable
          onPress={() => {
            Keyboard.dismiss();
            openLogMarks(logParams(state));
          }}
          accessibilityRole="button"
          accessibilityLabel={READY_COPY.logMarks}
          style={({ pressed }) => [
            styles.plus,
            { backgroundColor: c.buttonPrimaryBg, borderColor: c.tabBarBg },
            pressed && { transform: [{ scale: 0.95 }] },
          ]}
        >
          <Ionicons name="add" size={32} color={c.buttonPrimaryText} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The + rises over the screen above: the negative margin gives that strip back to the screen.
  wrap: { paddingTop: PLUS_LIFT, marginTop: -PLUS_LIFT },
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, fontWeight: '600' },
  gap: { width: PLUS_SIZE + 12 },
  plusRow: { position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center' },
  plus: {
    width: PLUS_SIZE,
    height: PLUS_SIZE,
    borderRadius: PLUS_SIZE / 2,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
