import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { logEvent } from '../services/logging/logEvent';
import { buildMigrationCard, buildTodayActionStarted } from '../services/marks/markEvents';
import {
  markMigrationCardSeen,
  shouldShowMigrationCard,
} from '../services/storage/marksCardStorage';
import { useMarks } from '../components/readiness/useMarks';
import ReadinessPane from '../components/readiness/ReadinessPane';
import WeeklyCardSheet, { weeklyMarks } from '../components/share/WeeklyCardSheet';
import EmptyState from '../components/EmptyState';
import { openLogMarks, openRedoList } from '../navigation/marksLauncher';
import { READY_COPY as COPY } from '../constants/readinessCopy';
import { TODAY_COPY, paperLabel, todayItemText } from '../constants/todayCopy';
import { paperShortLabel } from '../data/paperMap';
import { marksStats, type PaperMarks } from '../utils/marksReadiness';
import { examsToday } from '../utils/buildToday';
import { subjectDisplayName } from '../utils/subjectDisplay';
import { isWeeklyCardDay, weekStartOf } from '../utils/weeklyCard';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

/**
 * Ready (Home): "how ready am I to nail each exam", from marks on real past-paper questions.
 * One pane per subject, one bar per paper, the first thing to do today, and + Log marks.
 * Spec: org/specs/2.0-beta/ux.md §2, §5.
 */
export default function HomeScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'HomeMain'>>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { subjects, model, today, bySubject, loaded, loadCount } = useMarks({ withToday: true });

  const [migrationCard, setMigrationCard] = useState(false);
  const [weeklyOpen, setWeeklyOpen] = useState(false);

  // Asked again whenever the marks change, so it goes as soon as something is logged.
  useFocusEffect(
    useCallback(() => {
      let live = true;
      void shouldShowMigrationCard().then((show) => {
        if (live) setMigrationCard(show);
      });
      return () => {
        live = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [model?.entries.length]),
  );

  const visible = useMemo(() => (model?.papers ?? []).filter((r) => !r.hidden), [model]);
  const next = useMemo(
    () =>
      visible.reduce<PaperMarks | null>((best, r) => {
        if (r.daysUntil == null || r.daysUntil < 0) return best;
        return !best || r.daysUntil < best.daysUntil! ? r : best;
      }, null),
    [visible],
  );
  /** "All your exams are done" only when every visible paper has a date and all are past. */
  const allExamsDone =
    visible.length > 0 && visible.every((r) => r.daysUntil != null && r.daysUntil < 0);
  const banked = useMemo(() => {
    if (!model) return null;
    const now = new Date();
    return marksStats(model, { start: weekStartOf(now).getTime(), end: now.getTime() + 1 }).banked;
  }, [model]);

  // readiness_home_viewed once per focus, counts only.
  const loggedFor = useRef(0);
  useEffect(() => {
    if (loadCount === 0 || loggedFor.current === loadCount) return;
    loggedFor.current = loadCount;
    void logEvent('readiness_home_viewed', {
      subjects: subjects.length,
      papers_with_dates: visible.filter((r) => r.date != null).length,
    });
  }, [loadCount, subjects.length, visible]);

  // ── Next up + Today ───────────────────────────────────────────────────────
  const openItems = useMemo(
    () => (today?.items ?? []).filter((i) => !i.done && i.item.type !== 'review'),
    [today],
  );
  const nextItem = openItems[0]?.item ?? null;
  const nextText = nextItem && model ? todayItemText(nextItem, model) : null;
  const minutesLeft = openItems.reduce((n, i) => n + i.item.minutes, 0);

  const onNextUp = () => {
    if (!nextItem || !nextText) {
      openLogMarks({ entryPoint: 'ready' });
      return;
    }
    if (nextItem.type === 'redo') {
      void logEvent('today_action_started', buildTodayActionStarted({ type: 'redo' }));
      openRedoList({ subjectId: nextItem.subjectId, paperId: nextItem.paperId });
      return;
    }
    tabNav.navigate('Plan');
  };

  const satToday = model ? examsToday(model).map(paperLabel) : [];
  const todayLine = !today
    ? null
    : satToday.length > 0 && openItems.length === 0
      ? TODAY_COPY.examDay(satToday)
      : today.plan.kind === 'rest'
        ? TODAY_COPY.restDay
        : today.allDone
          ? TODAY_COPY.allDone
          : openItems.length > 0
            ? TODAY_COPY.ready(openItems.length, minutesLeft)
            : null;

  const answerMigrationCard = (action: 'log' | 'dismiss') => {
    setMigrationCard(false);
    void markMigrationCardSeen();
    void logEvent('marks_migration_card', buildMigrationCard({ action }));
    if (action === 'log') openLogMarks({ entryPoint: 'ready' });
  };

  // ── Weekly "show someone" card ────────────────────────────────────────────
  const week = useMemo(() => (model ? weeklyMarks(model, new Date()) : null), [model]);
  const nowDate = new Date();
  const showWeekly = !!week?.any && isWeeklyCardDay(nowDate);

  // Opened from the Sunday summary notification (the param is a nonce).
  const weeklyCardParam = route.params?.weeklyCard;
  const handledWeeklyParam = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!weeklyCardParam || !week || handledWeeklyParam.current === weeklyCardParam) return;
    handledWeeklyParam.current = weeklyCardParam;
    if (week.any) setWeeklyOpen(true);
  }, [weeklyCardParam, week]);

  const openDates = () => tabNav.navigate('Settings', { screen: 'ExamDates' });

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {COPY.title}
        </Text>
        {banked != null && subjects.length > 0 && (
          <Text style={styles.metaLine}>{COPY.banked(banked)}</Text>
        )}
        {next && (
          <Text style={styles.metaLine} numberOfLines={2}>
            {COPY.nextExam(
              subjectDisplayName(next.subjectName),
              paperShortLabel(next.paper),
              next.daysUntil ?? 0,
            )}
          </Text>
        )}
        <View style={styles.metaSpacer} />

        {subjects.length === 0 ? (
          <EmptyState
            icon="library-outline"
            title={COPY.noSubjectsTitle}
            body={COPY.noSubjectsBody}
            cta={COPY.noSubjectsCta}
            onCta={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
          />
        ) : (
          <>
            {/* ── Once, for students who used the app before marks ── */}
            {migrationCard && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{COPY.migrationTitle}</Text>
                <Text style={styles.cardBody}>{COPY.migrationBody}</Text>
                <View style={styles.cardActions}>
                  <Pressable
                    style={styles.smallBtn}
                    onPress={() => answerMigrationCard('log')}
                    accessibilityRole="button"
                  >
                    <Text style={styles.smallBtnText}>{COPY.migrationCta}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => answerMigrationCard('dismiss')}
                    hitSlop={10}
                    accessibilityRole="button"
                  >
                    <Text style={styles.link}>{COPY.migrationDismiss}</Text>
                  </Pressable>
                </View>
              </View>
            )}

            {/* ── Next up: above the panes, so it is on first paint on an SE ── */}
            {loaded && (
              <Pressable style={styles.primaryBtn} onPress={onNextUp} accessibilityRole="button">
                <Text style={styles.primaryBtnText}>{COPY.nextUp}</Text>
                <Text style={styles.primaryBtnSub} numberOfLines={2}>
                  {nextText?.title ?? COPY.logMarks}
                </Text>
              </Pressable>
            )}

            {/* ── Weekly card entry (Sunday + Monday) ── */}
            {showWeekly && week && (
              <Pressable
                onPress={() => setWeeklyOpen(true)}
                style={styles.row}
                accessibilityRole="button"
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {nowDate.getDay() === 1 ? 'Last week' : 'Your week'} ·{' '}
                    {week.banked > 0
                      ? `${week.banked} mark${week.banked === 1 ? '' : 's'} banked`
                      : `${week.redone} question${week.redone === 1 ? '' : 's'} redone`}
                  </Text>
                  <Text style={styles.rowBody}>Show someone how it went</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}

            {/* ── No upcoming date: one nudge. Every paper sat: one card. ── */}
            {loaded && !next && (
              <Pressable style={styles.row} onPress={openDates} accessibilityRole="button">
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {allExamsDone ? COPY.allDoneTitle : COPY.addDatesTitle}
                  </Text>
                  <Text style={styles.rowBody}>
                    {allExamsDone ? COPY.allDoneBody : COPY.addDatesBody}
                  </Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}

            {/* ── One pane per subject, one bar per paper ── */}
            {loaded &&
              bySubject.map((s) => (
                <ReadinessPane
                  key={s.subject.id}
                  subject={s.subject}
                  paletteIdx={s.paletteIdx}
                  rows={s.rows}
                  theme={theme}
                  onPressBar={(r) =>
                    stackNav.navigate('ExamDetail', { subjectId: r.subjectId, paperId: r.paper.id })
                  }
                  onPressBoard={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
                  onPressHeader={() =>
                    tabNav.navigate('Practice', {
                      screen: 'PracticeHome',
                      params: { subjectId: s.subject.id },
                    })
                  }
                />
              ))}

            {/* ── Today, one line ── */}
            {todayLine && (
              <Pressable
                style={styles.row}
                onPress={() => tabNav.navigate('Plan')}
                accessibilityRole="button"
              >
                <Text style={[styles.todayText, styles.rowText]}>{todayLine}</Text>
                {openItems.length > 0 && today?.plan.kind !== 'rest' && (
                  <Text style={styles.link}>{TODAY_COPY.readyStart}</Text>
                )}
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      {subjects.length > 0 && (
        <Pressable
          style={styles.fab}
          onPress={() => openLogMarks({ entryPoint: 'ready' })}
          accessibilityRole="button"
          accessibilityLabel={COPY.logMarks}
        >
          <Text style={styles.fabText}>{COPY.logMarksFab}</Text>
        </Pressable>
      )}

      {week && model && (
        <WeeklyCardSheet
          visible={weeklyOpen}
          onClose={() => setWeeklyOpen(false)}
          week={week}
          model={model}
        />
      )}
    </View>
  );
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    /** Room under the last card for the floating button. */
    content: { padding: 16, paddingBottom: 96 },

    title: {
      fontSize: 28,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    metaLine: { fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary, marginTop: 4 },
    metaSpacer: { height: 14 },

    card: {
      backgroundColor: theme.colors.cardBg,
      borderRadius: theme.radii.card,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      padding: 14,
      marginBottom: 12,
    },
    cardTitle: { fontSize: 15, fontWeight: '700', color: theme.colors.textPrimary },
    cardBody: { fontSize: 13, lineHeight: 18, color: theme.colors.textSecondary, marginTop: 4 },
    cardActions: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 12 },
    smallBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    smallBtnText: { fontSize: 14, fontWeight: '600', color: theme.colors.buttonPrimaryText },
    link: { fontSize: 14, fontWeight: '600', color: theme.colors.accent },

    primaryBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 13,
      paddingHorizontal: 16,
      alignItems: 'center',
      marginBottom: 12,
    },
    primaryBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 13, opacity: 0.85 },
    primaryBtnSub: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 16,
      fontWeight: '600',
      marginTop: 2,
      textAlign: 'center',
    },

    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.colors.cardBg,
      borderRadius: 12,
      padding: 12,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
    },
    rowText: { flex: 1 },
    rowTitle: { fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary },
    rowBody: { fontSize: 12, color: theme.colors.textSecondary, marginTop: 2 },
    chevron: { fontSize: 16, color: theme.colors.textMuted },
    todayText: { fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },

    fab: {
      position: 'absolute',
      right: 16,
      bottom: 16,
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: 26,
      borderWidth: 1,
      borderColor: theme.colors.cardBorder,
      paddingHorizontal: 18,
      paddingVertical: 14,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 3 },
      elevation: 5,
    },
    fabText: { color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '700' },
  });
}
