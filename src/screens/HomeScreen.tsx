import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { useTheme } from '../context/ThemeContext';
import { usePlus } from '../context/PlusContext';
import { loadPlan, loadPlanConfig } from '../services/storage/planStorage';
import { loadAttempts } from '../services/storage/practiceStorage';
import { logEvent } from '../services/logging/logEvent';
import { computeWeeklyRhythm, rhythmLabel, type WeeklyRhythm } from '../utils/rhythm';
import { maybePromptOnRhythm } from '../utils/reviewPrompt';
import { computeBalanceWarning } from '../utils/balance';
import { buildCheckinIndex, isSessionDone } from '../utils/sessionDone';
import { nextExam, pickReviseWeakest } from '../utils/readiness';
import { useReadiness } from '../components/readiness/useReadiness';
import ReadinessPane from '../components/readiness/ReadinessPane';
import type { WeeklyPlan } from '../types/plan';
import type { AppTabParamList } from '../navigation/TabNavigator';
import type { HomeStackParamList } from '../navigation/HomeNavigator';
import type { PracticeAttempt } from '../types/practice';
import WeeklyCard, { type WeeklyCardTopic } from '../components/share/WeeklyCard';
import { shareCardImage } from '../components/share/shareCard';
import {
  computeWeeklyStats,
  isWeeklyCardDay,
  weeklyCardRangeLabel,
  weeklyCardWindow,
} from '../utils/weeklyCard';
import { shortTopicName } from '../services/notifications/reminderSchedule';
import EmptyState from '../components/EmptyState';
import { READY_COPY as COPY } from '../constants/readinessCopy';
import { paperShortLabel } from '../data/paperMap';
import { subjectDisplayName } from '../utils/subjectDisplay';
import type { Theme } from '../themes';

const CONF_BAR_COLORS = ['#E24B4A', '#EF9F27', '#FAC775', '#97C459', '#1D9E75'];

function createStyles(theme: Theme) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: theme.colors.screenBg },
    content: { padding: 16, paddingBottom: 28 },

    title: {
      fontSize: 28,
      fontWeight: theme.fonts.headingWeight,
      color: theme.colors.textPrimary,
      fontFamily: theme.fonts.heading,
      letterSpacing: theme.fonts.letterSpacingHeading,
    },
    metaLine: { fontSize: 13, fontWeight: '500', color: theme.colors.textSecondary, marginTop: 4 },
    metaSpacer: { height: 14 },

    nudge: {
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
    nudgeTitle: { fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary },
    nudgeBody: { fontSize: 11, color: theme.colors.textMuted, marginTop: 2 },

    primaryBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      borderRadius: theme.radii.button,
      paddingVertical: 15,
      paddingHorizontal: 16,
      alignItems: 'center',
      marginTop: 4,
      marginBottom: 12,
    },
    primaryBtnText: { color: theme.colors.buttonPrimaryText, fontSize: 16, fontWeight: '600' },
    primaryBtnSub: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 13,
      opacity: 0.8,
      marginTop: 2,
    },

    todayCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: theme.colors.cardBg,
      borderRadius: 14,
      paddingVertical: 12,
      paddingHorizontal: 14,
      borderWidth: 0.5,
      borderColor: theme.colors.cardBorder,
      marginBottom: 8,
    },
    todayText: { flex: 1, fontSize: 14, fontWeight: '600', color: theme.colors.textPrimary },
    todayBtn: {
      backgroundColor: theme.colors.buttonPrimaryBg,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 10,
    },
    todayBtnText: { fontSize: 13, fontWeight: '600', color: theme.colors.buttonPrimaryText },
    todayLink: { fontSize: 13, fontWeight: '600', color: theme.colors.accent },
  });
}

const PLUS_PROMOS = [
  { icon: '🎨', text: 'Unlock all app themes — Soft Focus, Neon and Dark Terminal — with Plus.' },
  { icon: '📅', text: 'Upgrade to Plus to create 60 and 90-day study plans.' },
  { icon: '✏️', text: 'Plan your revision manually, day by day, with Plus.' },
  { icon: '📊', text: 'See your confidence trend over time with Plus Analytics.' },
];

/**
 * Ready (Home, 2.0): "how ready am I to nail each exam". One pane per subject, one bar per paper
 * (src/utils/readiness.ts), Revise weakest, and today's plan as a one-line card.
 * Spec: org/specs/2.0-readiness.md.
 */
export default function HomeScreen() {
  const tabNav = useNavigation<BottomTabNavigationProp<AppTabParamList>>();
  const stackNav = useNavigation<NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>>();
  const route = useRoute<RouteProp<HomeStackParamList, 'HomeMain'>>();
  const { theme } = useTheme();
  const { isPlus } = usePlus();
  const { subjects, topics: allTopics, bySubject, allRows, loaded, loadCount } = useReadiness();

  const styles = useMemo(() => createStyles(theme), [theme]);

  // Pick a random promo once per mount so it feels fresh each time the screen is visited
  const promo = useMemo(
    () => PLUS_PROMOS[Math.floor(Math.random() * PLUS_PROMOS.length)],

    [],
  );

  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [balanceWarning, setBalanceWarning] =
    useState<ReturnType<typeof computeBalanceWarning>>(null);
  const [warnDismissed, setWarnDismissed] = useState(false);
  const [rhythm, setRhythm] = useState<WeeklyRhythm | null>(null);
  const [attempts, setAttempts] = useState<PracticeAttempt[]>([]);
  const [attemptsLoaded, setAttemptsLoaded] = useState(false);
  const [weeklyCardOpen, setWeeklyCardOpen] = useState(false);
  const weeklyCardRef = useRef<any>(null);

  const load = useCallback(async () => {
    const [p, a, config] = await Promise.all([loadPlan(), loadAttempts(), loadPlanConfig()]);
    setPlan(p);
    setAttempts(a);
    setAttemptsLoaded(true);
    setWarnDismissed(false);
    setRhythm(computeWeeklyRhythm(a, new Date(), config.studyDays?.length ?? 5));
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    setBalanceWarning(computeBalanceWarning(subjects, allTopics, attempts, plan));
  }, [subjects, allTopics, attempts, plan]);

  useEffect(() => {
    if (rhythm) void maybePromptOnRhythm(rhythm.rhythmWeeks);
  }, [rhythm]);

  // ── Readiness ─────────────────────────────────────────────────────────────
  const subjectName = useMemo(() => new Map(subjects.map((s) => [s.id, s.name])), [subjects]);
  /** Copy uses the subject without its board ("Chemistry", not "AQA Chemistry"). */
  const displayName = useCallback(
    (subjectId: string) => subjectDisplayName(subjectName.get(subjectId) ?? ''),
    [subjectName],
  );
  const weakest = useMemo(() => pickReviseWeakest(allRows), [allRows]);
  const next = useMemo(() => nextExam(allRows), [allRows]);
  const visibleRows = useMemo(() => allRows.filter((r) => !r.hidden), [allRows]);
  /** R6-5: "All your exams are done" only when every visible paper has a date and all are past. */
  const allExamsDone = useMemo(
    () =>
      visibleRows.length > 0 && visibleRows.every((r) => r.daysUntil != null && r.daysUntil < 0),
    [visibleRows],
  );
  /** Every visible paper with topics is >= 80% -> "Top up your weakest". */
  const allStrong = useMemo(() => {
    const withTopics = visibleRows.filter((r) => r.total > 0);
    return withTopics.length > 0 && withTopics.every((r) => r.percent >= 80);
  }, [visibleRows]);

  // readiness_home_viewed once per focus (one reload per focus), counts only.
  const loggedFor = useRef(0);
  useEffect(() => {
    if (loadCount === 0 || loggedFor.current === loadCount) return;
    loggedFor.current = loadCount;
    void logEvent('readiness_home_viewed', {
      subjects: subjects.length,
      papers_with_dates: allRows.filter((r) => !r.hidden && r.date != null).length,
    });
  }, [loadCount, subjects.length, allRows]);

  const openTopic = useCallback(
    (subjectId: string, topicId: string) =>
      tabNav.navigate('Practice', {
        screen: 'Session',
        params: { topicId, subjectId, returnTo: 'Home' },
      }),
    [tabNav],
  );

  // ── Today (compact plan card) ─────────────────────────────────────────────
  const checkinIndex = useMemo(() => buildCheckinIndex(attempts), [attempts]);
  const today = useMemo(() => {
    if (!plan || plan.sessions.length === 0) return null;
    const d = new Date();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const sessions = plan.sessions.filter((s) => s.date === iso);
    const firstOpen = sessions.find((s) => !isSessionDone(s, checkinIndex)) ?? null;
    return { count: sessions.length, firstOpen };
  }, [plan, checkinIndex]);

  // ── Weekly "show someone" card ─────────────────────────────────────────────
  // Derived from local attempts each time Home loads; nothing is stored.
  const weekly = useMemo(() => {
    const nowDate = new Date();
    const window = weeklyCardWindow(nowDate);
    const stats = computeWeeklyStats(attempts, window);
    const topicById = new Map(allTopics.map((t) => [t.id, t]));
    const greenTopics: WeeklyCardTopic[] = stats.turnedGreen.flatMap((id) => {
      const t = topicById.get(id);
      return t
        ? [{ id, name: shortTopicName(t.name), subjectName: subjectName.get(t.subjectId) ?? '' }]
        : [];
    });
    return {
      ...stats,
      greenTopics,
      rangeLabel: weeklyCardRangeLabel(window),
      isLastWeek: nowDate.getDay() === 1,
      showEntry: isWeeklyCardDay(nowDate) && stats.checkins > 0,
    };
  }, [attempts, allTopics, subjectName]);

  // Opened from the Sunday summary notification (the param is a nonce).
  const weeklyCardParam = route.params?.weeklyCard;
  const handledWeeklyParam = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!weeklyCardParam || !attemptsLoaded || handledWeeklyParam.current === weeklyCardParam)
      return;
    handledWeeklyParam.current = weeklyCardParam;
    if (weekly.checkins > 0) setWeeklyCardOpen(true);
  }, [weeklyCardParam, attemptsLoaded, weekly.checkins]);

  const shareWeeklyCard = useCallback(async () => {
    const green = weekly.greenTopics.length;
    const fallback =
      green > 0
        ? `${green} topic${green === 1 ? '' : 's'} turned green this week on NailExams!`
        : `${weekly.checkins} check-in${weekly.checkins === 1 ? '' : 's'} this week on NailExams.`;
    await shareCardImage(weeklyCardRef, fallback, 'share_card', { type: 'weekly' });
    setWeeklyCardOpen(false);
  }, [weekly]);

  const nextLabel = next
    ? COPY.nextExam(displayName(next.subjectId), paperShortLabel(next.paper), next.daysUntil ?? 0)
    : null;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{COPY.title}</Text>
      {rhythm && (
        <Text style={styles.metaLine} accessibilityLabel={`Days this week: ${rhythmLabel(rhythm)}`}>
          {COPY.rhythm(rhythm.daysThisWeek, plan ? rhythm.target : null)}
        </Text>
      )}
      {nextLabel && (
        <Text style={styles.metaLine} numberOfLines={2}>
          {nextLabel}
        </Text>
      )}
      <View style={styles.metaSpacer} />

      {/* ── Weekly card entry (Sunday + Monday) ── */}
      {weekly.showEntry && (
        <Pressable
          onPress={() => setWeeklyCardOpen(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: theme.colors.cardBg,
            borderRadius: 14,
            padding: 14,
            marginBottom: 14,
            borderWidth: 1,
            borderColor: theme.colors.cardBorder,
          }}
          accessibilityRole="button"
          accessibilityLabel="See your week and share it"
        >
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {CONF_BAR_COLORS.map((c) => (
              <View key={c} style={{ width: 5, height: 18, borderRadius: 2, backgroundColor: c }} />
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: theme.colors.textPrimary }}>
              {weekly.isLastWeek ? 'Last week' : 'Your week'}
              {weekly.greenTopics.length > 0
                ? ` · ${weekly.greenTopics.length} topic${weekly.greenTopics.length === 1 ? '' : 's'} turned green`
                : ` · ${weekly.checkins} check-in${weekly.checkins === 1 ? '' : 's'}`}
            </Text>
            <Text style={{ fontSize: 11, color: theme.colors.textMuted, marginTop: 2 }}>
              Show someone how it went →
            </Text>
          </View>
        </Pressable>
      )}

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
          {/* ── Revise weakest: above the panes, so it is on first paint on an SE (copy spec rule 9) ── */}
          {weakest && (
            <Pressable
              style={styles.primaryBtn}
              onPress={() => {
                void logEvent('revise_weakest_tapped', { source: 'home' });
                openTopic(weakest.row.subjectId, weakest.topic.id);
              }}
              accessibilityRole="button"
              accessibilityLabel={COPY.reviseWeakestA11y(
                displayName(weakest.row.subjectId),
                weakest.row.paper.name,
                weakest.row.percent,
              )}
            >
              <Text style={styles.primaryBtnText}>
                {allStrong ? COPY.topUpWeakest : COPY.reviseWeakest}
              </Text>
              <Text style={styles.primaryBtnSub} numberOfLines={1}>
                {COPY.reviseWeakestLine2(
                  displayName(weakest.row.subjectId),
                  paperShortLabel(weakest.row.paper),
                  weakest.row.percent,
                )}
              </Text>
            </Pressable>
          )}

          {/* ── No upcoming date (none set, or past + undated papers): one nudge. Every paper sat: one card. ── */}
          {loaded && !next && !allExamsDone && (
            <Pressable
              style={styles.nudge}
              onPress={() => tabNav.navigate('Settings', { screen: 'ExamDates' })}
              accessibilityRole="button"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.nudgeTitle}>{COPY.addDatesTitle}</Text>
                <Text style={styles.nudgeBody}>{COPY.addDatesBody}</Text>
              </View>
              <Text style={{ fontSize: 16, color: theme.colors.textMuted }}>›</Text>
            </Pressable>
          )}
          {loaded && allExamsDone && (
            <Pressable
              style={styles.nudge}
              onPress={() => tabNav.navigate('Settings', { screen: 'ExamDates' })}
              accessibilityRole="button"
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.nudgeTitle}>{COPY.allDoneTitle}</Text>
                <Text style={styles.nudgeBody}>{COPY.allDoneBody}</Text>
              </View>
              <Text style={{ fontSize: 16, color: theme.colors.textMuted }}>›</Text>
            </Pressable>
          )}

          {/* ── One pane per subject, one bar per paper ── */}
          {bySubject.map((s) => (
            <ReadinessPane
              key={s.subject.id}
              subject={s.subject}
              paletteIdx={s.paletteIdx}
              rows={s.rows}
              anyCheckedIn={s.anyCheckedIn}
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

          {/* ── Today's plan, one line ── */}
          {today ? (
            <Pressable
              style={styles.todayCard}
              onPress={() => tabNav.navigate('Plan')}
              accessibilityRole="button"
            >
              <Text style={styles.todayText}>
                {today.count === 0
                  ? COPY.todayRest
                  : today.firstOpen
                    ? COPY.todayCard(today.count)
                    : COPY.todayDone}
              </Text>
              {today.firstOpen && (
                <Pressable
                  style={styles.todayBtn}
                  onPress={() => openTopic(today.firstOpen!.subjectId, today.firstOpen!.topicId)}
                  accessibilityRole="button"
                >
                  <Text style={styles.todayBtnText}>{COPY.todayStart}</Text>
                </Pressable>
              )}
            </Pressable>
          ) : (
            <Pressable
              style={styles.todayCard}
              onPress={() => tabNav.navigate('Settings', { screen: 'PlanSettings' })}
              accessibilityRole="button"
            >
              <Text style={styles.todayText}>{COPY.noPlan}</Text>
              <Text style={styles.todayLink}>{COPY.makePlan}</Text>
            </Pressable>
          )}
        </>
      )}

      {/* ── Subject balance warning ── */}
      {balanceWarning && !warnDismissed && (
        <Pressable
          onPress={() => setWarnDismissed(true)}
          style={{
            flexDirection: 'row',
            alignItems: 'flex-start',
            gap: 10,
            backgroundColor: balanceWarning.severity === 3 ? '#FAEEDA' : theme.colors.cardBg,
            borderRadius: 12,
            padding: 12,
            marginTop: 8,
            borderWidth: 1,
            borderColor: balanceWarning.severity === 3 ? '#EF9F27' : theme.colors.cardBorder,
          }}
        >
          <Text style={{ fontSize: 18 }}>
            {balanceWarning.type === 'neglected'
              ? '⚖️'
              : balanceWarning.type === 'weekly_skew'
                ? '📊'
                : '💡'}
          </Text>
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                lineHeight: 18,
                color: balanceWarning.severity === 3 ? '#633806' : theme.colors.textPrimary,
              }}
            >
              {balanceWarning.message}
            </Text>
            <Text
              style={{
                fontSize: 11,
                marginTop: 2,
                color: balanceWarning.severity === 3 ? '#854D0E' : theme.colors.textMuted,
              }}
            >
              {balanceWarning.detail}
            </Text>
          </View>
          <Text style={{ fontSize: 16, color: theme.colors.textMuted, marginTop: 1 }}>×</Text>
        </Pressable>
      )}

      {/* ── Plus promo banner — free users only ── */}
      {!isPlus && (
        <Pressable
          onPress={() => tabNav.navigate('Settings', { screen: 'Paywall' })}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            backgroundColor: theme.colors.cardBg,
            borderRadius: 14,
            padding: 14,
            marginTop: 8,
            borderWidth: 1,
            borderColor: theme.colors.cardBorder,
          }}
        >
          <Text style={{ fontSize: 22 }}>{promo.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, color: theme.colors.textSecondary, lineHeight: 17 }}>
              {promo.text}
            </Text>
          </View>
          <View
            style={{
              backgroundColor: '#FAC775',
              borderRadius: 8,
              paddingHorizontal: 8,
              paddingVertical: 3,
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: '700', color: '#633806' }}>PLUS</Text>
          </View>
        </Pressable>
      )}

      {/* ── Weekly card preview + share (student-initiated; nothing is posted) ── */}
      <Modal
        visible={weeklyCardOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setWeeklyCardOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}
          onPress={() => setWeeklyCardOpen(false)}
        >
          <Pressable
            onPress={() => {}}
            style={{
              backgroundColor: theme.colors.cardBg,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingTop: 20,
              paddingHorizontal: 20,
              paddingBottom: 40,
              alignItems: 'center',
            }}
          >
            <WeeklyCard
              cardRef={weeklyCardRef}
              rangeLabel={weekly.rangeLabel}
              greenTopics={weekly.greenTopics}
              checkins={weekly.checkins}
              topicsRevised={weekly.topicsRevised}
            />
            <Text
              style={{
                fontSize: 11,
                color: theme.colors.textMuted,
                marginTop: 12,
                textAlign: 'center',
              }}
            >
              Only shared if you send it. Nothing is posted anywhere.
            </Text>
            <Pressable
              onPress={() => void shareWeeklyCard()}
              style={{
                alignSelf: 'stretch',
                marginTop: 14,
                paddingVertical: 15,
                alignItems: 'center',
                backgroundColor: theme.colors.buttonPrimaryBg,
                borderRadius: theme.radii.button,
              }}
              accessibilityRole="button"
            >
              <Text
                style={{ color: theme.colors.buttonPrimaryText, fontSize: 15, fontWeight: '600' }}
              >
                Share my week
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setWeeklyCardOpen(false)}
              style={{ marginTop: 12, padding: 6 }}
            >
              <Text style={{ color: theme.colors.textMuted, fontSize: 13 }}>Not now</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
