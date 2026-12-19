import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { logEvent } from '../services/logging/logEvent';
import { markPercentNoteSeen, percentNoteSeen } from '../services/storage/readyNotesStorage';
import { useMarks } from '../components/readiness/useMarks';
import ReadinessPane from '../components/readiness/ReadinessPane';
import WeeklyCardSheet, { weeklyMarks } from '../components/share/WeeklyCardSheet';
import EmptyState from '../components/EmptyState';
import { startTodayItem } from '../components/today/startTodayItem';
import { openLogMarks, openRedoList } from '../navigation/marksLauncher';
import { offerReadyTour, type TourRect, type TourStep } from '../navigation/readyTour';
import { READY_COPY as COPY } from '../constants/readinessCopy';
import { TODAY_COPY, nextUpTime, nextUpTitle, paperLabel } from '../constants/todayCopy';
import { paperShortLabel } from '../data/paperMap';
import { marksStats, redoList, type PaperMarks } from '../utils/marksReadiness';
import { examsToday } from '../utils/buildToday';
import { subjectDisplayName } from '../utils/subjectDisplay';
import { isWeeklyCardDay, weekStartOf } from '../utils/weeklyCard';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { Theme } from '../themes';

/**
 * Ready (Home): "how ready am I to nail each exam", from marks on real past-paper questions.
 * Next up (starts the first open Today item), the redo list once anything is logged, one pane per
 * subject with one bar per paper, and + Log marks. Spec: org/specs/2.0-beta/ready-ux-eval.md.
 * Spec: org/specs/2.0-beta/ux.md §2, §5.
 */
export default function HomeScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'HomeMain'>>();
  const { theme } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { subjects, model, today, bySubject, loaded, loadCount } = useMarks({ withToday: true });

  const [weeklyOpen, setWeeklyOpen] = useState(false);
  /** null until read; true once the "62% = …" line was dismissed on this account. */
  const [noteSeen, setNoteSeen] = useState<boolean | null>(null);

  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setFocused(true);
      void percentNoteSeen().then((seen) => {
        if (live) setNoteSeen(seen);
      });
      return () => {
        live = false;
        setFocused(false);
      };
    }, []),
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

  // ── Next up: Today's first open item, started right here ──────────────────
  const listed = useMemo(
    () => (today?.items ?? []).filter((i) => i.item.type !== 'review'),
    [today],
  );
  const openItems = listed.filter((i) => !i.done);
  const nextItem = openItems[0]?.item ?? null;
  const nextTitle = nextItem && model ? nextUpTitle(nextItem, model) : null;
  // The time sits on the small line (one line, never cut off at large text), not in the title.
  const nextTime = nextItem ? nextUpTime(nextItem) : '';
  const nextSmall =
    listed.length > 1
      ? COPY.nextUpOf(listed.length - openItems.length + 1, listed.length, nextTime)
      : COPY.nextUpOnly(nextTime);

  const onNextUp = () => {
    if (nextItem && model) startTodayItem(nextItem, model, tabNav, 'ready');
  };

  /** Nothing to start: one quiet line about the day instead of a second "Log marks" button. */
  const satToday = model ? examsToday(model).map(paperLabel) : [];
  const dayLine =
    !today || nextTitle
      ? null
      : satToday.length > 0
        ? TODAY_COPY.examDay(satToday)
        : today.plan.kind === 'rest'
          ? TODAY_COPY.restDay
          : today.allDone
            ? TODAY_COPY.allDone
            : null;

  // ── Redo list, once anything has been logged ──────────────────────────────
  const redos = useMemo(() => (model ? redoList(model) : null), [model]);
  const showRedoRow = !!model && model.entries.length > 0 && !!redos;

  // ── "62% = …", once: the first bar (Ready's order) that shows a % ─────────
  const noteRow =
    noteSeen === false
      ? (bySubject
          .flatMap((s) => s.rows)
          .find((r) => !r.hidden && r.state === 'shown' && r.percent != null) ?? null)
      : null;
  const dismissNote = () => {
    setNoteSeen(true);
    void markPercentNoteSeen();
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

  // ── One-time tour: Ready says where its controls are, ReadyTour draws it ──
  const scroll = useRef<ScrollView>(null);
  const barRef = useRef<View>(null);
  const nextRef = useRef<View>(null);
  const logRef = useRef<View>(null);
  /** The first pane with a paper the student sits. */
  const tourSubject = bySubject.find((s) => s.rows.some((r) => !r.hidden))?.subject.id;
  const canTour = focused && loaded && !!tourSubject && !weeklyOpen;
  const hasNext = !!nextTitle;
  useEffect(() => {
    if (!canTour) return;
    const refs = { bar: barRef, log: logRef, next: nextRef };
    const measure = async (step: TourStep): Promise<TourRect | null> => {
      const ref = step === 'tabs' ? null : refs[step];
      scroll.current?.scrollTo?.({ y: 0, animated: false });
      const rect = await measured(ref);
      // Low on a small phone: bring it up, so there is room for the words.
      const over = rect ? rect.y + rect.height - Dimensions.get('window').height * 0.6 : 0;
      if (step !== 'bar' || over <= 0) return rect;
      scroll.current?.scrollTo?.({ y: over, animated: false });
      return measured(ref);
    };
    return offerReadyTour({
      steps: ['bar', 'log', ...(hasNext ? (['next'] as const) : []), 'tabs'],
      measure,
      onDone: () => scroll.current?.scrollTo?.({ y: 0, animated: false }),
    });
  }, [canTour, hasNext]);

  const openDates = () => tabNav.navigate('Settings', { screen: 'ExamDates' });

  return (
    <View style={styles.container}>
      <ScrollView ref={scroll} contentContainerStyle={styles.content}>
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
            {/* ── Next up: above the panes, so it is on first paint on an SE ── */}
            {loaded && nextTitle && (
              <Pressable
                ref={nextRef}
                style={styles.primaryBtn}
                onPress={onNextUp}
                accessibilityRole="button"
                accessibilityLabel={COPY.nextUpA11y(nextTitle, nextSmall)}
              >
                <Text style={styles.primaryBtnText}>{nextSmall}</Text>
                <Text style={styles.primaryBtnSub} numberOfLines={4}>
                  {nextTitle}
                </Text>
              </Pressable>
            )}
            {loaded && dayLine && (
              <Pressable
                style={styles.row}
                onPress={() => tabNav.navigate('Plan')}
                accessibilityRole="button"
              >
                <Text style={[styles.todayText, styles.rowText]}>{dayLine}</Text>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            )}

            {/* ── Redo list: the "win back" half of the loop, once anything is logged ── */}
            {loaded && showRedoRow && redos && (
              <Pressable
                style={styles.row}
                onPress={() => openRedoList()}
                accessibilityRole="button"
              >
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>
                    {COPY.redoRow(redos.due.length, redos.comingUp.length)}
                  </Text>
                  <Text style={styles.rowBody}>{COPY.redoRowBody}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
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
                  percentNoteFor={noteRow && noteRow.subjectId === s.subject.id ? noteRow : null}
                  onPercentNoteDone={dismissNote}
                  firstBarRef={s.subject.id === tourSubject ? barRef : undefined}
                  onPressHeader={() =>
                    tabNav.navigate('Practice', {
                      screen: 'PracticeHome',
                      params: { subjectId: s.subject.id },
                    })
                  }
                />
              ))}
          </>
        )}
      </ScrollView>

      {subjects.length > 0 && (
        <Pressable
          ref={logRef}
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

/** Where a control is on screen, once a scroll has settled; null if it isn't drawn. */
function measured(ref: React.RefObject<View | null> | null): Promise<TourRect | null> {
  return new Promise((resolve) => {
    setTimeout(() => {
      if (!ref?.current?.measureInWindow) {
        resolve(null);
        return;
      }
      ref.current.measureInWindow((x, y, width, height) =>
        resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
      );
    }, 60);
  });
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
    chevron: { fontSize: 16, color: theme.colors.textSecondary },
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
