import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { useReadiness } from '../components/readiness/useReadiness';
import { saveProfile } from '../services/storage/nailexamsStorage';
import { logEvent } from '../services/logging/logEvent';
import { shortTopicName } from '../services/notifications/reminderSchedule';
import { readinessBucket, sortWeakestFirst } from '../utils/readiness';
import { now } from '../utils/time';
import { TILE_PALETTE } from '../constants/palette';
import { EXAM_DETAIL_COPY as COPY, durationLabel } from '../constants/readinessCopy';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

const CONF_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];

function formatExamDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  });
}

/** One exam paper: readiness, coverage, topics weakest first (2.0, spec: 2.0-readiness.md). */
export default function ExamDetailScreen() {
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const route = useRoute<RouteProp<HomeStackParamList, 'ExamDetail'>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'ExamDetail'>>();
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const { subjectId, paperId } = route.params;
  const { profile, bySubject, loaded, reload } = useReadiness();

  const entry = bySubject.find((s) => s.subject.id === subjectId);
  const row = entry?.rows.find((r) => r.paper.id === paperId);
  const palette = TILE_PALETTE[(entry?.paletteIdx ?? 0) % TILE_PALETTE.length];
  const topics = useMemo(() => (row ? sortWeakestFirst(row.topics) : []), [row]);
  const canHide = (entry?.rows.length ?? 0) > 1;

  useLayoutEffect(() => {
    stackNav.setOptions({ title: entry?.subject.name ?? '' });
  }, [stackNav, entry?.subject.name]);

  // exam_detail_opened once per paper visit, after data has loaded (no content: id + band only).
  const logged = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded || !row || logged.current === row.key) return;
    logged.current = row.key;
    void logEvent('exam_detail_opened', { paper_id: row.paper.id, readiness_bucket: readinessBucket(row.percent) });
  }, [loaded, row]);

  if (!entry || !row) {
    return <View style={styles.container} />;
  }

  const openTopic = (topicId: string) =>
    tabNav.navigate('Practice', { screen: 'Session', params: { topicId, subjectId, returnTo: 'Home' } });

  const startWeakest = () => {
    const weakest = topics[0];
    if (!weakest) return;
    void logEvent('revise_weakest_tapped', { source: 'exam_detail' });
    openTopic(weakest.id);
  };

  const setHidden = async (hide: boolean) => {
    if (!profile) return;
    const current = new Set(profile.hiddenPaperIds ?? []);
    if (hide) current.add(row.key); else current.delete(row.key);
    await saveProfile({ ...profile, hiddenPaperIds: [...current], updatedAt: now() });
    await reload();
  };

  const confirmHide = () =>
    Alert.alert(COPY.hideConfirmTitle, COPY.hideConfirmBody, [
      { text: 'Cancel', style: 'cancel' },
      { text: COPY.hideConfirmCta, style: 'destructive', onPress: () => void setHidden(true) },
    ]);

  const meta = [
    row.date ? formatExamDate(row.date) : COPY.noDate,
    row.daysUntil != null ? COPY.countdown(row.daysUntil) : null,
    row.paper.durationMins ? durationLabel(row.paper.durationMins) : null,
  ].filter(Boolean).join(' · ');

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{row.paper.name}</Text>
      <Text style={styles.meta}>{meta}</Text>
      {row.hidden && <Text style={styles.hiddenNote}>{COPY.hiddenNote}</Text>}

      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: palette.bg }]}>
          <Text style={[styles.tileVal, { color: row.color }]}>{row.percent}%</Text>
          <Text style={[styles.tileLabel, { color: palette.text }]}>{COPY.readiness}</Text>
        </View>
        <View style={[styles.tile, { backgroundColor: palette.bg }]}>
          <Text style={[styles.tileVal, { color: palette.text }]}>{row.checkedIn}/{row.total}</Text>
          <Text style={[styles.tileLabel, { color: palette.text }]}>{COPY.checkedIn}</Text>
        </View>
      </View>

      {topics.length > 0 && !row.hidden && (
        <Pressable style={styles.primaryBtn} onPress={startWeakest} accessibilityRole="button">
          <Text style={styles.primaryBtnText}>{COPY.startWeakest}</Text>
        </Pressable>
      )}

      <View style={styles.links}>
        <Pressable
          onPress={() => tabNav.navigate('Settings', { screen: 'ExamDates', params: { subjectId, paperId } })}
          hitSlop={6}
        >
          <Text style={styles.link}>{COPY.editDate}</Text>
        </Pressable>
        <Pressable
          onPress={() => tabNav.navigate('Practice', { screen: 'PracticeHome', params: { subjectId } })}
          hitSlop={6}
        >
          <Text style={styles.link}>{COPY.topicsInSubject}</Text>
        </Pressable>
      </View>

      <Text style={styles.sectionHeader}>{COPY.topicsHeader}</Text>
      {topics.length === 0 ? (
        <Text style={styles.empty}>{COPY.noTopics}</Text>
      ) : (
        <View style={styles.list}>
          {topics.map((t, i) => {
            const conf = t.confidence ?? 0;
            return (
              <Pressable
                key={t.id}
                style={[styles.topicRow, i === topics.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => openTopic(t.id)}
              >
                <Text style={styles.topicName} numberOfLines={2}>{shortTopicName(t.name)}</Text>
                {conf === 0 ? (
                  <View style={[styles.pill, styles.pillUnchecked]}>
                    <Text style={styles.pillTextMuted}>{COPY.notCheckedIn}</Text>
                  </View>
                ) : (
                  <View style={[styles.pill, { backgroundColor: CONF_COLORS[conf - 1] + '33' }]}>
                    <Text style={[styles.pillText, { color: theme.colors.textPrimary }]}>{conf}/5</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}

      {canHide && (
        <Pressable
          style={styles.hideBtn}
          onPress={() => (row.hidden ? void setHidden(false) : confirmHide())}
          accessibilityRole="button"
        >
          <Text style={styles.hideBtnText}>{row.hidden ? COPY.unhideUnit : COPY.hideUnit}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 40 },
    title: {
      fontSize: 24, fontWeight: theme.fonts.headingWeight, color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading, letterSpacing: theme.fonts.letterSpacingHeading,
    },
    meta: { fontSize: 13, color: theme.colors.textMuted, marginTop: 4, marginBottom: 14 },
    hiddenNote: { fontSize: 12, color: theme.colors.textMuted, fontStyle: 'italic', marginBottom: 12 },
    tiles: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    tile: { flex: 1, borderRadius: theme.radii.card, padding: 14, alignItems: 'center' },
    tileVal: { fontSize: 26, fontWeight: '800' },
    tileLabel: { fontSize: 12, fontWeight: '600', marginTop: 2, opacity: 0.8 },
    primaryBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg, borderRadius: theme.radii.button,
      paddingVertical: 15, alignItems: 'center', marginBottom: 12,
    },
    primaryBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' },
    links: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18, gap: 12 },
    link: { fontSize: 13, fontWeight: '600', color: theme.colors.accent },
    sectionHeader: {
      fontSize: 12, fontWeight: '700', color: theme.colors.textMuted, textTransform: 'uppercase',
      letterSpacing: 0.5, marginBottom: 8,
    },
    empty: { fontSize: 13, color: theme.colors.textMuted },
    list: { backgroundColor: theme.colors.cardBg, borderRadius: theme.radii.card, overflow: 'hidden' },
    topicRow: {
      flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12,
      borderBottomWidth: 0.5, borderBottomColor: theme.colors.divider,
    },
    topicName: { flex: 1, fontSize: 14, color: theme.colors.textPrimary },
    pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
    pillUnchecked: { backgroundColor: theme.colors.divider },
    pillText: { fontSize: 11, fontWeight: '600' },
    pillTextMuted: { fontSize: 11, fontWeight: '500', color: theme.colors.textMuted },
    hideBtn: { alignItems: 'center', paddingVertical: 14, marginTop: 18 },
    hideBtnText: { fontSize: 13, color: theme.colors.textMuted, textDecorationLine: 'underline' },
  });
}
