import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, View, type ScrollView } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Ionicons } from '@expo/vector-icons';

import { Text } from '../components/ui/Text';
import { useTheme } from '../context/ThemeContext';
import { logEvent } from '../services/logging/logEvent';
import { readyNote, readyNoteDone, type ReadyNote } from '../services/storage/readyNotesStorage';
import { useMarks } from '../components/readiness/useMarks';
import { glowFor } from '../components/ui/Glow';
import { HelpButton, RowCard, Screen, ScreenTitle } from '../components/ui/Screen';
import ReadyHero from '../components/readiness/ReadyHero';
import ReadinessPane from '../components/readiness/ReadinessPane';
import WeeklyCardSheet, { weeklyMarks } from '../components/share/WeeklyCardSheet';
import EmptyState from '../components/EmptyState';
import { todayIcon } from '../components/today/todayIcon';
import { startTodayItem } from '../components/today/startTodayItem';
import { openRedoList } from '../navigation/marksLauncher';
import {
  LOG_TOUR_STEPS,
  offerReadyTour,
  replayReadyTour,
  type ScreenTourStep,
  type TourRect,
} from '../navigation/readyTour';
import { READY_COPY as COPY } from '../constants/readinessCopy';
import { TODAY_COPY, nextUpTime, nextUpTitle, paperLabel } from '../constants/todayCopy';
import { marksStats, redoList, type PaperMarks } from '../utils/marksReadiness';
import { examsToday } from '../utils/buildToday';
import { isWeeklyCardDay, weekStartOf } from '../utils/weeklyCard';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';

/**
 * Ready (Home): "how ready am I to nail each exam", from marks on real past-paper questions.
 * The next exam big at the top, Next up (starts the first open Today item), then one card per paper
 * under its subject, then the redo list. Log marks is the + in the tab bar (navigation/TabBar.tsx).
 * Specs: org/specs/2.0-beta/ready-ux-eval.md, org/specs/ui-revamp/direction.html.
 */
export default function HomeScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'HomeMain'>>();
  const { theme } = useTheme();
  const { subjects, model, today, bySubject, loaded, loadCount } = useMarks({ withToday: true });

  const [weeklyOpen, setWeeklyOpen] = useState(false);
  /** The one-time line about the %; null until read. */
  const [note, setNote] = useState<ReadyNote | null>(null);

  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setFocused(true);
      void readyNote().then((n) => {
        if (live) setNote(n);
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
  /** The exam at the top; with no dates yet, the first paper on the screen. */
  const hero = useMemo(() => {
    if (next) return next;
    const rows = bySubject.flatMap((s) => s.rows).filter((r) => !r.hidden);
    return rows.find((r) => r.date == null) ?? null;
  }, [next, bySubject]);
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
  const resting = satToday.length === 0 && today?.plan.kind === 'rest';
  /** Until they pick their own days: what Today is for, instead of a "Rest day" they never chose. */
  const planWeek = !!today && !today.weekPlanned && !allExamsDone && satToday.length === 0;

  // ── Redo list, once anything has been logged ──────────────────────────────
  const redos = useMemo(() => (model ? redoList(model) : null), [model]);
  const showRedoRow = !!model && model.entries.length > 0 && !!redos;

  // ── What the % means (or that it changed), once: the first bar (Ready's order) that shows a % ─────────
  const noteRow =
    note === 'new' || note === 'changed'
      ? (bySubject
          .flatMap((s) => s.rows)
          .find((r) => !r.hidden && r.state === 'shown' && r.percent != null) ?? null)
      : null;
  const dismissNote = () => {
    setNote('done');
    void readyNoteDone();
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
  /** The first pane with a paper the student sits. */
  const tourSubject = bySubject.find((s) => s.rows.some((r) => !r.hidden))?.subject.id;
  const canTour = focused && loaded && !!tourSubject && !weeklyOpen;
  const hasNext = !!nextTitle;
  useEffect(() => {
    if (!canTour) return;
    const refs = { bar: barRef, next: nextRef };
    const measure = async (step: ScreenTourStep): Promise<TourRect | null> => {
      const ref = step === 'bar' || step === 'next' ? refs[step] : null;
      scroll.current?.scrollTo?.({ y: 0, animated: false });
      const rect = await measured(ref);
      // Low on a small phone: bring it up, so there is room for the words.
      const over = rect ? rect.y + rect.height - Dimensions.get('window').height * 0.6 : 0;
      if (step !== 'bar' || over <= 0) return rect;
      scroll.current?.scrollTo?.({ y: over, animated: false });
      return measured(ref);
    };
    return offerReadyTour({
      steps: ['bar', 'log', ...LOG_TOUR_STEPS, ...(hasNext ? (['next'] as const) : []), 'tabs'],
      measure,
      onDone: () => scroll.current?.scrollTo?.({ y: 0, animated: false }),
    });
  }, [canTour, hasNext]);

  const openDates = () => tabNav.navigate('Settings', { screen: 'ExamDates' });

  const openPaper = (r: PaperMarks) =>
    stackNav.navigate('ExamDetail', { subjectId: r.subjectId, paperId: r.paper.id });
  const c = theme.colors;

  return (
    <View style={styles.container}>
      <Screen glow={glowFor(hero?.percent)} scrollRef={scroll}>
        <ScreenTitle
          sub={banked != null && subjects.length > 0 ? COPY.banked(banked) : null}
          right={
            tourSubject ? <HelpButton label={COPY.howItWorks} onPress={replayReadyTour} /> : null
          }
        >
          {COPY.title}
        </ScreenTitle>

        {subjects.length === 0 ? (
          <EmptyState
            icon="library-outline"
            title={COPY.noSubjectsTitle}
            body={COPY.noSubjectsBody}
            cta={COPY.noSubjectsCta}
            onCta={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
          />
        ) : (
          loaded && (
            <>
              {hero && <ReadyHero row={hero} onPress={() => openPaper(hero)} />}

              {/* ── Next up: above the papers, so it is on first paint on an SE ── */}
              {nextTitle && nextItem && (
                <Pressable
                  ref={nextRef}
                  style={({ pressed }) => [
                    styles.next,
                    { backgroundColor: c.buttonPrimaryBg },
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={onNextUp}
                  accessibilityRole="button"
                  accessibilityLabel={COPY.nextUpA11y(nextTitle, nextSmall)}
                >
                  <View style={styles.nextIcon}>
                    <Ionicons name={todayIcon(nextItem)} size={22} color={c.textPrimary} />
                  </View>
                  <View style={styles.nextText}>
                    <Text style={[styles.nextSmall, { color: c.profileCardMeta }]}>
                      {nextSmall}
                    </Text>
                    <Text
                      style={[styles.nextTitle, { color: c.buttonPrimaryText }]}
                      numberOfLines={4}
                    >
                      {nextTitle}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={c.buttonPrimaryText} />
                </Pressable>
              )}
              {dayLine && !(planWeek && resting) && (
                <RowCard
                  icon="checkmark-circle-outline"
                  title={dayLine}
                  body={resting && today ? TODAY_COPY.restDayBody(today.nextStudyDay) : undefined}
                  onPress={() => tabNav.navigate('Plan')}
                />
              )}
              {planWeek && (
                <RowCard
                  icon="today-outline"
                  title={TODAY_COPY.planWeek}
                  body={TODAY_COPY.planWeekShort}
                  onPress={() =>
                    tabNav.navigate('Settings', {
                      screen: 'PlanSettings',
                      params: { returnTo: 'Home' },
                    })
                  }
                />
              )}

              {/* ── Weekly card entry (Sunday + Monday) ── */}
              {showWeekly && week && (
                <RowCard
                  icon="sparkles-outline"
                  title={`${nowDate.getDay() === 1 ? 'Last week' : 'Your week'}: ${
                    week.banked > 0
                      ? `${week.banked} mark${week.banked === 1 ? '' : 's'} banked`
                      : `${week.redone} question${week.redone === 1 ? '' : 's'} redone`
                  }`}
                  body="Show someone how it went"
                  onPress={() => setWeeklyOpen(true)}
                />
              )}

              {/* ── No upcoming date: one nudge. Every paper sat: one card. ── */}
              {!next && (
                <RowCard
                  icon="calendar-outline"
                  title={allExamsDone ? COPY.allDoneTitle : COPY.addDatesTitle}
                  body={allExamsDone ? COPY.allDoneBody : COPY.addDatesBody}
                  onPress={openDates}
                />
              )}

              {/* ── One group per subject, one card per paper ── */}
              {bySubject.map((s) => (
                <ReadinessPane
                  key={s.subject.id}
                  subject={s.subject}
                  rows={s.rows}
                  theme={theme}
                  onPressBar={openPaper}
                  onPressBoard={() => tabNav.navigate('Settings', { screen: 'EditSubjects' })}
                  percentNoteFor={noteRow && noteRow.subjectId === s.subject.id ? noteRow : null}
                  percentChanged={note === 'changed'}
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

              {/* ── Redo list: the "win back" half of the loop, once anything is logged ── */}
              {showRedoRow && redos && (
                <View style={styles.redo}>
                  <RowCard
                    icon="refresh"
                    title={COPY.redoRow(redos.due.length, redos.comingUp.length)}
                    body={COPY.redoRowBody(redos.due.length, redos.comingUp.length)}
                    onPress={() => openRedoList()}
                  />
                </View>
              )}
            </>
          )
        )}
      </Screen>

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

const styles = StyleSheet.create({
  container: { flex: 1 },
  next: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    borderRadius: 22,
    padding: 14,
  },
  nextIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FAC775',
  },
  nextText: { flex: 1 },
  nextSmall: { fontSize: 13, lineHeight: 18 },
  nextTitle: { fontSize: 16, lineHeight: 21, fontWeight: '700' },
  redo: { marginTop: 12 },
});
