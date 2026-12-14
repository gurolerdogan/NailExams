import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../context/ThemeContext';
import { loadPlanConfig, savePlanConfig } from '../services/storage/planStorage';
import { rescheduleAll } from '../services/notifications/notificationService';
import { MINUTES_OPTIONS, minutesPerDayOf } from '../utils/studyDays';
import type { PlanConfig } from '../types/plan';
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
 * Today settings: minutes per study day and which days are study days. Saved on every tap; the other
 * fields of the stored config (2.0 plan: duration, topics per day, order) are kept as they were, and
 * the old plan itself is never touched.
 */
export default function PlanSettingsScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [config, setConfig] = useState<PlanConfig | null>(null);
  const changed = useRef(false);

  useEffect(() => {
    void loadPlanConfig().then(setConfig);
    return () => {
      // Rest days change the reminders. Once, on the way out, is enough.
      if (changed.current) void rescheduleAll();
    };
  }, []);

  if (!config) return <View style={styles.container} />;

  const change = (next: Partial<PlanConfig>) => {
    const full = { ...config, ...next };
    changed.current = true;
    setConfig(full);
    void savePlanConfig(full);
  };
  const toggleDay = (day: number) => {
    const days = config.studyDays.includes(day)
      ? config.studyDays.filter((d) => d !== day)
      : [...config.studyDays, day].sort();
    if (days.length > 0) change({ studyDays: days });
  };

  const minutes = minutesPerDayOf(config);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.label}>Minutes on a study day</Text>
      <View style={styles.row}>
        {MINUTES_OPTIONS.map((m) => {
          const on = m === minutes;
          return (
            <Pressable
              key={m}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => change({ minutesPerDay: m })}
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
    </ScrollView>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 48 },
    label: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.colors.textPrimary,
      marginTop: 12,
      marginBottom: 10,
    },
    row: { flexDirection: 'row', gap: 8 },
    chip: {
      flex: 1,
      minHeight: 46,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.button,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
    },
    day: { borderRadius: 12 },
    chipOn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderColor: theme.colors.buttonPrimaryBg,
    },
    chipText: { fontSize: 15, fontWeight: '600', color: theme.colors.textPrimary },
    chipTextOn: { color: theme.colors.buttonPrimaryText },
    hint: {
      fontSize: 13,
      lineHeight: 18,
      color: theme.colors.textSecondary,
      marginTop: 10,
      marginBottom: 14,
    },
  });
