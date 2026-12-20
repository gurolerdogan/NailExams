import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';

import { Text } from '../components/ui/Text';
import { TODAY_COPY as COPY } from '../constants/todayCopy';
import { useTheme } from '../context/ThemeContext';
import { loadPlanConfig, savePlanConfig } from '../services/storage/planStorage';
import { rescheduleAll } from '../services/notifications/notificationService';
import { MINUTES_OPTIONS, minutesPerDayOf } from '../utils/studyDays';
import type { PlanConfig } from '../types/plan';
import type { SettingsStackParamList } from '../navigation/SettingsNavigator';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { Theme } from '../themes';

const DAYS = [
  { short: 'M', name: 'Monday' },
  { short: 'T', name: 'Tuesday' },
  { short: 'W', name: 'Wednesday' },
  { short: 'T', name: 'Thursday' },
  { short: 'F', name: 'Friday' },
  { short: 'S', name: 'Saturday' },
  { short: 'S', name: 'Sunday' },
];

/**
 * Plan your week: minutes per study day and which days are study days. Saved on every tap ("Save my week" keeps the
 * defaults too, and goes back to the tab it was opened from); the other
 * fields of the stored config (2.0 plan: duration, topics per day, order) are kept as they were, and
 * the old plan itself is never touched.
 */
export default function PlanSettingsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [config, setConfig] = useState<PlanConfig | null>(null);
  const changed = useRef(false);
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const returnTo = useRoute<RouteProp<SettingsStackParamList, 'PlanSettings'>>().params?.returnTo;

  useEffect(() => {
    void loadPlanConfig().then(setConfig);
    return () => {
      // Rest days change the reminders. Once, on the way out, is enough.
      if (changed.current) void rescheduleAll();
    };
  }, []);

  if (!config) return <View style={styles.container} />;

  const minutes = minutesPerDayOf(config);

  const change = (next: Partial<PlanConfig>) => {
    // The minutes are always written: they mark the week as planned (todayService weekPlanned).
    const full = { ...config, minutesPerDay: minutes, ...next };
    changed.current = true;
    setConfig(full);
    return savePlanConfig(full);
  };
  const save = async () => {
    await change({});
    changed.current = false;
    void rescheduleAll();
    if (returnTo) tabNav.navigate(returnTo);
  };
  const toggleDay = (day: number) => {
    const days = config.studyDays.includes(day)
      ? config.studyDays.filter((d) => d !== day)
      : [...config.studyDays, day].sort();
    if (days.length > 0) void change({ studyDays: days });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.lead}>{COPY.planWeekBody}</Text>

      <Text style={styles.label}>Study days</Text>
      <View style={styles.row}>
        {DAYS.map((d, i) => {
          const on = config.studyDays.includes(i);
          return (
            <Pressable
              key={d.name}
              style={[styles.chip, styles.day, on && styles.chipOn]}
              onPress={() => toggleDay(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={d.name}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{d.short}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>The rest are rest days: nothing to do and no reminders.</Text>

      <Text style={styles.label}>Minutes on a study day</Text>
      <View style={styles.row}>
        {MINUTES_OPTIONS.map((m) => {
          const on = m === minutes;
          return (
            <Pressable
              key={m}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => void change({ minutesPerDay: m })}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${m} minutes`}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{m}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>
        Today fits inside this. A timed paper can take longer: you can always say not now.
      </Text>

      {returnTo && (
        <Pressable style={styles.save} onPress={() => void save()} accessibilityRole="button">
          <Text style={styles.saveText}>{COPY.planWeekSave}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 48 },
    label: {
      fontSize: 18,
      fontWeight: '700',
      color: theme.colors.textPrimary,
      marginTop: 14,
      marginBottom: 12,
    },
    lead: { fontSize: 16, lineHeight: 23, color: theme.colors.textPrimary },
    save: {
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      marginTop: 14,
    },
    saveText: { fontSize: 16, fontWeight: '700', color: theme.colors.buttonPrimaryText },
    row: { flexDirection: 'row', gap: 8 },
    chip: {
      flex: 1,
      minHeight: 52,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.pillSwitcherBg,
      borderRadius: theme.radii.button,
    },
    day: { borderRadius: 12 },
    chipOn: { backgroundColor: theme.colors.buttonPrimaryBg },
    chipText: { fontSize: 16, fontWeight: '700', color: theme.colors.textPrimary },
    chipTextOn: { color: theme.colors.buttonPrimaryText },
    hint: {
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.textSecondary,
      marginTop: 10,
      marginBottom: 14,
    },
  });
